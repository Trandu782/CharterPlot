import type { VisualizerDefinition } from '@/engine/schema';
import {
  computeInventoryLifoFifo,
  DEFAULT_INVENTORY_LIFO_FIFO_PARAMS,
  type InventoryLifoFifoOutput,
  type InventoryLifoFifoParams,
} from '@/math/fsa/inventory-lifo-fifo-inflation';

function fmtDollar(v: number, decimals = 0): string {
  const sign = v < 0 ? '-' : '';
  return `${sign}\\$${Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export const inventoryLifoFifoInflationDefinition: VisualizerDefinition<
  InventoryLifoFifoParams,
  InventoryLifoFifoOutput
> = {
  id: 'fsa-inventory-lifo-fifo-inflation',
  slug: 'inventory-lifo-fifo-inflation',
  schemaVersion: 1,
  title: 'Inventory valuation, inflation divergence, and NRV write-downs',
  subtitle:
    'Compare LIFO, FIFO, and weighted-average cost across inflation and deflation regimes, convert LIFO reserves to FIFO equivalents, and contrast IFRS NRV with US GAAP lower of cost or market.',
  curriculum: {
    level: 'level-1',
    curriculumYear: 2027,
    volumeNumber: 4,
    topicSlug: 'financial-statement-analysis',
    topicTitle: 'Financial Statement Analysis',
    learningModules: [
      {
        number: 6,
        title: 'Analysis of Inventories',
      },
      {
        number: 10,
        title: 'Financial Reporting Quality',
      },
    ],
    losKeywords: [
      'LIFO vs FIFO',
      'LIFO reserve',
      'LIFO liquidation',
      'inflation and deflation',
      'inventory turnover',
      'lower of cost and NRV',
      'lower of cost or market',
      'weighted-average cost',
      'write-down reversal',
    ],
    accessTier: 'free',
  },
  supportedViews: ['primary-2d', 'heatmap-2d'],
  parameters: [
    {
      id: 'mode',
      label: 'Analysis view',
      symbolLatex: '\\text{Mode}',
      varKey: 'mode',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 3,
      step: 1,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.mode,
      options: [
        { value: 0, label: 'LIFO vs FIFO' },
        { value: 1, label: 'Reserve conv.' },
        { value: 2, label: 'NRV / LCM' },
        { value: 3, label: 'FIFO vs WAC' },
      ],
      group: 'Analysis mode',
    },
    {
      id: 'inflationRate',
      label: 'Annual price & cost inflation (π)',
      symbolLatex: '\\pi',
      varKey: 'infl',
      colorRole: 'accent',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.1,
      max: 0.2,
      step: 0.01,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.inflationRate,
      group: 'Multi-year inflation model',
    },
    {
      id: 'unitGrowthRate',
      label: 'Annual unit growth rate (g)',
      symbolLatex: 'g',
      varKey: 'growth',
      colorRole: 'series-a',
      unit: '%',
      format: 'percent',
      precision: 1,
      min: -0.15,
      max: 0.3,
      step: 0.01,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitGrowthRate,
      group: 'Multi-year inflation model',
    },
    {
      id: 'liqUnits',
      label: 'Year-5 LIFO liquidation shock',
      symbolLatex: '\\Delta Q_{\\text{liq}}',
      varKey: 'liq',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 20000,
      step: 100,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.liqUnits,
      dynamicBounds: (current) => ({
        max: Math.max(0, current.baseInvUnits),
        reason: 'Liquidation cannot exceed base inventory units Q_base.',
      }),
      group: 'Multi-year inflation model',
    },
    {
      id: 'q1',
      label: 'Year-1 units sold',
      symbolLatex: 'Q_1',
      varKey: 'q1',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 1000,
      max: 50000,
      step: 500,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.q1,
      group: 'Base layer inputs',
    },
    {
      id: 'baseInvUnits',
      label: 'Base inventory units',
      symbolLatex: 'Q_{\\text{base}}',
      varKey: 'qbase',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 200,
      max: 20000,
      step: 100,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.baseInvUnits,
      group: 'Base layer inputs',
    },
    {
      id: 'unitPrice',
      label: 'Year-1 selling price',
      symbolLatex: 'P_1',
      varKey: 'price',
      colorRole: 'neutral',
      format: 'currency',
      precision: 2,
      min: 5,
      max: 100,
      step: 1,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitPrice,
      group: 'Base layer inputs',
    },
    {
      id: 'unitCost',
      label: 'Year-1 unit cost',
      symbolLatex: 'c_1',
      varKey: 'cost',
      colorRole: 'neutral',
      format: 'currency',
      precision: 2,
      min: 1,
      max: 80,
      step: 0.5,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.unitCost,
      dynamicBounds: (current) => ({
        max: Math.max(1, current.unitPrice - 0.5),
        reason: 'Unit cost should stay below selling price P_1.',
      }),
      group: 'Base layer inputs',
    },
    {
      id: 'convCogsReported',
      label: 'Reported LIFO COGS',
      symbolLatex: '\\text{COGS}_{\\text{L}}',
      varKey: 'cogsL',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 0,
      min: 500,
      max: 10000,
      step: 20,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.convCogsReported,
      group: 'Reserve conversion',
    },
    {
      id: 'convWriteDown',
      label: 'Write-down allowance charge',
      symbolLatex: '\\Delta\\text{Allow.}',
      varKey: 'wd',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 200,
      step: 1,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.convWriteDown,
      group: 'Reserve conversion',
    },
    {
      id: 'convBegInv',
      label: 'Beginning gross LIFO inventory',
      symbolLatex: '\\text{Inv}_{0,\\text{L}}',
      varKey: 'inv0',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 100,
      max: 2000,
      step: 5,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.convBegInv,
      group: 'Reserve conversion',
    },
    {
      id: 'convEndInv',
      label: 'Ending gross LIFO inventory',
      symbolLatex: '\\text{Inv}_{1,\\text{L}}',
      varKey: 'inv1',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 0,
      min: 100,
      max: 2000,
      step: 5,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.convEndInv,
      group: 'Reserve conversion',
    },
    {
      id: 'convBegReserve',
      label: 'Beginning LIFO reserve',
      symbolLatex: '\\text{Res}_0',
      varKey: 'res0',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 300,
      step: 1,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.convBegReserve,
      group: 'Reserve conversion',
    },
    {
      id: 'convEndReserve',
      label: 'Ending LIFO reserve',
      symbolLatex: '\\text{Res}_1',
      varKey: 'res1',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 0,
      max: 300,
      step: 1,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.convEndReserve,
      group: 'Reserve conversion',
    },
    {
      id: 'nrvCost',
      label: 'Historical cost',
      symbolLatex: 'C',
      varKey: 'nrvCost',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 1,
      max: 10,
      step: 0.05,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.nrvCost,
      group: 'NRV / LCM corridor',
    },
    {
      id: 'nrvValue',
      label: '2017 NRV (ceiling)',
      symbolLatex: '\\text{NRV}',
      varKey: 'nrv',
      colorRole: 'accent',
      format: 'decimal',
      precision: 2,
      min: 1,
      max: 10,
      step: 0.05,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.nrvValue,
      group: 'NRV / LCM corridor',
    },
    {
      id: 'nrvReplCost',
      label: 'Replacement cost',
      symbolLatex: '\\text{RC}',
      varKey: 'rc',
      colorRole: 'series-b',
      format: 'decimal',
      precision: 2,
      min: 1,
      max: 10,
      step: 0.05,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.nrvReplCost,
      group: 'NRV / LCM corridor',
    },
    {
      id: 'nrvNormalProfit',
      label: 'Normal profit margin',
      symbolLatex: '\\text{NP}',
      varKey: 'np',
      colorRole: 'neutral',
      format: 'decimal',
      precision: 2,
      min: 0,
      max: 4,
      step: 0.05,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.nrvNormalProfit,
      group: 'NRV / LCM corridor',
    },
    {
      id: 'nrvRebound',
      label: '2018 NRV change',
      symbolLatex: '\\Delta\\text{NRV}',
      varKey: 'dNrv',
      colorRole: 'series-a',
      format: 'decimal',
      precision: 2,
      min: -2,
      max: 3,
      step: 0.05,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.nrvRebound,
      group: 'NRV / LCM corridor',
    },
    {
      id: 'wacUnitsSold',
      label: 'Units sold (out of 25)',
      symbolLatex: 'Q_s',
      varKey: 'qs',
      colorRole: 'accent',
      format: 'decimal',
      precision: 0,
      min: 5,
      max: 25,
      step: 1,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.wacUnitsSold,
      group: 'FIFO vs. WAC lots',
    },
    {
      id: 'wacSalePrice',
      label: 'Unit selling price',
      symbolLatex: 'P_s',
      varKey: 'ps',
      colorRole: 'neutral',
      format: 'currency',
      precision: 0,
      min: 100,
      max: 400,
      step: 5,
      defaultValue: DEFAULT_INVENTORY_LIFO_FIFO_PARAMS.wacSalePrice,
      group: 'FIFO vs. WAC lots',
    },
  ],
  formulas: [
    {
      id: 'lifo-fifo-divergence',
      title: 'Multi-year FIFO ending inventory, sales growth, and LIFO reserve',
      symbolicLatex:
        '\\text{Inv}_{\\text{FIFO},5} = (\\htmlData{var=qbase}{Q_{\\text{base}}} - \\htmlData{var=liq}{\\Delta Q_{\\text{liq}}})\\htmlData{var=cost}{c_1}(1+\\htmlData{var=infl}{\\pi})^{4}, \\qquad \\text{Sales}_5 = Q_1 P_1 (1+\\htmlData{var=growth}{g})^{4}(1+\\htmlData{var=infl}{\\pi})^{4}',
      substitutedLatex: (_p, r) => {
        const y5 = r.year5;
        if (r.mode === 1) {
          const c = r.conversion;
          return `\\text{COGS}_{\\text{adj}} = ${c.reportedCogs.toFixed(0)} - ${c.writeDownCharge.toFixed(0)} - (${c.deltaReserve.toFixed(0)}) = ${c.adjustedCogs.toFixed(0)}, \\qquad \\text{TO}_{\\text{FIFO}} = ${c.adjustedTurnover.toFixed(2)}\\text{x}`;
        }
        if (r.mode === 2) {
          const k = r.corridor;
          return `\\text{IFRS}_{2018} = \\min(${k.cost.toFixed(2)},\\,${k.nrv2018.toFixed(2)}) = ${k.ifrsCarrying2018.toFixed(2)}, \\qquad \\text{GAAP}_{2018} = ${k.gaapCarrying2018.toFixed(2)}`;
        }
        if (r.mode === 3) {
          const w = r.fifoWac;
          return `\\text{WAC} = ${fmtDollar(w.wacPerUnit, 2)}, \\qquad \\text{GP}_{\\text{FIFO}} = ${fmtDollar(w.fifo.grossProfit, 0)} \\; vs.\\; \\text{GP}_{\\text{WAC}} = ${fmtDollar(w.wac.grossProfit, 0)}`;
        }
        return `\\text{Inv}_{\\text{FIFO},5} = ${fmtDollar(y5.fifoEndInv, 0)}, \\quad \\text{Inv}_{\\text{LIFO},5} = ${fmtDollar(y5.lifoEndInv, 0)}, \\quad \\text{Res}_5 = ${fmtDollar(y5.lifoReserve, 0)}, \\quad \\Delta\\text{Res}_5 = ${fmtDollar(y5.deltaLifoReserve, 0)}`;
      },
      linkedVars: [
        { varKey: 'qbase', label: 'Q_base', meaning: 'Constant base inventory layer units', colorRole: 'neutral' },
        { varKey: 'cost', label: 'c_1', meaning: 'Year-1 base layer unit cost', colorRole: 'neutral' },
        { varKey: 'infl', label: 'π', meaning: 'Annual unit price and cost inflation rate', colorRole: 'accent' },
        { varKey: 'growth', label: 'g', meaning: 'Annual unit volume growth rate', colorRole: 'series-a' },
        { varKey: 'liq', label: 'ΔQ_liq', meaning: 'Year-5 LIFO layer liquidation units', colorRole: 'series-b' },
      ],
    },
    {
      id: 'nrv-lcm-corridor',
      title: 'US GAAP LCM corridor and inventory turnover ratio',
      symbolicLatex:
        '\\text{Market} = \\text{median}\\!\\bigl(\\htmlData{var=rc}{\\text{RC}},\\;\\htmlData{var=nrv}{\\text{NRV}},\\;\\htmlData{var=nrv}{\\text{NRV}} - \\htmlData{var=np}{\\text{NP}}\\bigr), \\qquad \\text{TO} = \\frac{\\text{COGS}}{\\text{Inventory}}',
      substitutedLatex: (_p, r) => {
        const k = r.corridor;
        return `\\text{Market} = \\text{median}(${k.replCost.toFixed(2)},\\;${k.ceiling.toFixed(2)},\\;${k.floor.toFixed(2)}) = ${k.market.toFixed(2)}, \\qquad \\text{TO}_{\\text{LIFO},5} = ${r.year5.lifoTurnover.toFixed(2)}\\text{x}, \\; \\text{TO}_{\\text{FIFO},5} = ${r.year5.fifoTurnover.toFixed(2)}\\text{x}`;
      },
      linkedVars: [
        { varKey: 'rc', label: 'RC', meaning: 'Current replacement cost', colorRole: 'series-b' },
        { varKey: 'nrv', label: 'NRV', meaning: 'Net realizable value ceiling', colorRole: 'accent' },
        { varKey: 'np', label: 'NP', meaning: 'Normal profit margin defining floor', colorRole: 'neutral' },
      ],
    },
  ],
  kpis: [
    {
      id: 'primary-inv',
      label: 'Primary ending inventory',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.headline.lifoOrPrimaryInv,
      getDeltaLabel: (r) => {
        if (r.mode === 1) {
          return {
            text: `Avg LIFO ${r.conversion.avgLifoInv.toFixed(0)}`,
            tone: 'neutral',
          };
        }
        if (r.mode === 2) {
          return {
            text: `IFRS 2018 carrying (${r.corridor.ifrsReversal2018 > 0 ? `+${r.corridor.ifrsReversal2018.toFixed(2)} rev.` : 'no rev.'})`,
            tone: r.corridor.ifrsReversal2018 > 0 ? 'positive' : 'neutral',
          };
        }
        if (r.mode === 3) {
          return {
            text: `FIFO ending (${r.fifoWac.unitsRemaining} units)`,
            tone: 'positive',
          };
        }
        return {
          text: `LIFO Yr 5 (${r.priceRegime})`,
          tone: r.priceRegime === 'deflation' ? 'positive' : 'neutral',
        };
      },
    },
    {
      id: 'secondary-inv',
      label: 'Comparison ending inventory',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.headline.fifoOrSecondaryInv,
      getDeltaLabel: (r) => {
        if (r.mode === 1) {
          return {
            text: `Avg FIFO ${r.conversion.avgFifoInv.toFixed(0)}`,
            tone: 'positive',
          };
        }
        if (r.mode === 2) {
          return {
            text: `US GAAP 2018 carrying (0 rev.)`,
            tone: 'negative',
          };
        }
        if (r.mode === 3) {
          return {
            text: `WAC @ $${r.fifoWac.wacPerUnit.toFixed(2)}/unit`,
            tone: 'neutral',
          };
        }
        return {
          text: `FIFO Yr 5 (current cost)`,
          tone: r.year5.lifoReserve > 0 ? 'positive' : r.year5.lifoReserve < 0 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'reserve-or-gap',
      label: 'LIFO reserve / carrying gap',
      format: 'currency',
      precision: 0,
      getValue: (r) => r.headline.lifoReserveOrGap,
      getDeltaLabel: (r) => {
        if (r.mode === 1) {
          return {
            text: `ΔReserve ${r.conversion.deltaReserve >= 0 ? '+' : ''}${r.conversion.deltaReserve.toFixed(0)}`,
            tone: r.conversion.deltaReserve < 0 ? 'negative' : 'positive',
          };
        }
        if (r.mode === 2) {
          return {
            text: `IFRS − GAAP gap ${r.corridor.carryingGap2018.toFixed(2)}`,
            tone: r.corridor.carryingGap2018 > 0 ? 'positive' : 'neutral',
          };
        }
        if (r.mode === 3) {
          return {
            text: `FIFO − WAC GP spread`,
            tone: r.fifoWac.gpSpreadFifoMinusWac >= 0 ? 'positive' : 'negative',
          };
        }
        return {
          text:
            r.sanitizedParams.liqUnits > 0
              ? `Liq. GP boost $${r.year5.liquidationGpBoost.toFixed(0)}`
              : `ΔRes Yr 5: $${r.year5.deltaLifoReserve.toFixed(0)}`,
          tone: r.year5.lifoReserve > 0 ? 'neutral' : r.year5.lifoReserve < 0 ? 'negative' : 'neutral',
        };
      },
    },
    {
      id: 'turnover-gap',
      label: 'Turnover gap (LIFO − FIFO)',
      format: 'ratio',
      precision: 2,
      getValue: (r) => r.headline.turnoverGap,
      getDeltaLabel: (r) => {
        if (r.mode === 1) {
          return {
            text: `${r.conversion.reportedTurnover.toFixed(2)}x → ${r.conversion.adjustedTurnover.toFixed(2)}x`,
            tone: r.conversion.turnoverGap > 0 ? 'neutral' : 'positive',
          };
        }
        if (r.mode === 2) {
          return {
            text: `2017 write-down: ${r.corridor.ifrsWriteDown2017.toFixed(2)} vs ${r.corridor.gaapWriteDown2017.toFixed(2)}`,
            tone: 'neutral',
          };
        }
        if (r.mode === 3) {
          return {
            text: `GPM ${(r.fifoWac.fifo.gpm * 100).toFixed(1)}% vs ${(r.fifoWac.wac.gpm * 100).toFixed(1)}%`,
            tone: 'positive',
          };
        }
        return {
          text: r.isZeroLifoEndingInv
            ? 'Base layer fully liquidated'
            : `LIFO ${r.year5.lifoTurnover.toFixed(1)}x vs FIFO ${r.year5.fifoTurnover.toFixed(1)}x`,
          tone:
            r.year5.turnoverGap > 0
              ? 'positive'
              : r.year5.turnoverGap < 0
                ? 'negative'
                : 'neutral',
        };
      },
    },
  ],
  presets: [
    {
      id: 'ex3-inflation',
      label: 'Inflation baseline (Ex. 3)',
      tag: 'π = +4% · g = +10%',
      params: {
        mode: 0,
        q1: 20000,
        baseInvUnits: 2000,
        unitPrice: 15,
        unitCost: 8,
        unitGrowthRate: 0.1,
        inflationRate: 0.04,
        liqUnits: 0,
      },
      intuitionNote:
        'Steady 4% annual inflation pushes Year-5 FIFO ending inventory to $18,718 versus $16,000 under LIFO, lifting LIFO inventory turnover to 17.1x against 14.6x.',
    },
    {
      id: 'deflation-flip',
      label: 'Deflation ranking flip',
      tag: 'π = −5% · Neg. reserve',
      params: {
        mode: 0,
        q1: 20000,
        baseInvUnits: 2000,
        unitPrice: 15,
        unitCost: 8,
        unitGrowthRate: 0.1,
        inflationRate: -0.05,
        liqUnits: 0,
      },
      intuitionNote:
        'Falling unit costs invert every standard ranking: FIFO reports lower ending inventory, a negative LIFO reserve, higher COGS, lower gross margin, and faster turnover.',
    },
    {
      id: 'crux-reserve-conv',
      label: 'LIFO-to-FIFO bridge (PP 22)',
      tag: 'TO 5.83x · ΔRes −17',
      params: {
        mode: 1,
        convCogsReported: 3120,
        convWriteDown: 13,
        convBegInv: 465,
        convEndInv: 480,
        convBegReserve: 72,
        convEndReserve: 55,
      },
      intuitionNote:
        'Removing the valuation allowance charge and subtracting the negative change in the LIFO reserve raises adjusted COGS to 3,124 and yields an adjusted FIFO turnover of 5.83x.',
    },
    {
      id: 'hatsumei-nrv-lcm',
      label: 'NRV vs. LCM corridor (Ex. 1)',
      tag: 'IFRS rev. vs 0 GAAP',
      params: {
        mode: 2,
        nrvCost: 5.2,
        nrvValue: 4.9,
        nrvReplCost: 4.7,
        nrvNormalProfit: 0.5,
        nrvRebound: 0.5,
      },
      intuitionNote:
        'US GAAP clamps replacement cost inside the NRV floor-ceiling corridor for a larger initial write-down and blocks the subsequent rebound reversal permitted under IFRS.',
    },
  ],
  storySteps: [
    {
      id: 'step-inflation-divergence',
      stepIndex: 1,
      title: 'Inflation steadily widens the gap between LIFO and FIFO',
      body: 'When unit costs rise each year and inventory quantities stay flat, LIFO expenses the newest, costliest layers first and keeps historical costs on the balance sheet. By Year 5, the cumulative LIFO reserve explains why LIFO reports lower inventory, higher turnover, and slightly thinner gross margin.',
      params: {
        mode: 0,
        q1: 20000,
        baseInvUnits: 2000,
        unitPrice: 15,
        unitCost: 8,
        unitGrowthRate: 0.1,
        inflationRate: 0.04,
        liqUnits: 0,
      },
      highlightVarKey: 'infl',
    },
    {
      id: 'step-deflation-flip',
      stepIndex: 2,
      title: 'Crossing zero inflation reverses every comparative ratio',
      body: 'Push inflation below 0% to observe the deflation flip. Newest inventory becomes cheapest, so LIFO expenses lower costs while carrying older, higher-cost layers—turning the LIFO reserve negative and flipping gross margin and turnover rankings immediately.',
      params: {
        mode: 0,
        q1: 20000,
        baseInvUnits: 2000,
        unitPrice: 15,
        unitCost: 8,
        unitGrowthRate: 0.1,
        inflationRate: -0.05,
        liqUnits: 0,
      },
      highlightVarKey: 'infl',
    },
    {
      id: 'step-lifo-liquidation',
      stepIndex: 3,
      title: 'Liquidating an old LIFO layer artificially boosts Year-5 profit',
      body: 'In an inflationary regime, drawing down base inventory units releases stale Year-1 costs into COGS. Gross profit jumps even though underlying replacement margins did not improve, while the LIFO reserve shrinks toward zero.',
      params: {
        mode: 0,
        q1: 20000,
        baseInvUnits: 2000,
        unitPrice: 15,
        unitCost: 8,
        unitGrowthRate: 0.1,
        inflationRate: 0.06,
        liqUnits: 1000,
      },
      highlightVarKey: 'liq',
    },
    {
      id: 'step-nrv-lcm-reversal',
      stepIndex: 4,
      title: 'IFRS allows capped write-down reversals while US GAAP prohibits them',
      body: 'Switch to the NRV / LCM corridor to compare write-downs under falling prices and rebounds. IFRS measures inventory against NRV and reverses prior write-downs up to original cost, whereas US GAAP LIFO locks in the lower replacement-cost carrying value.',
      params: {
        mode: 2,
        nrvCost: 5.2,
        nrvValue: 4.9,
        nrvReplCost: 4.7,
        nrvNormalProfit: 0.5,
        nrvRebound: 0.5,
      },
      highlightVarKey: 'nrv',
    },
  ],
  compute: (params) => computeInventoryLifoFifo(params),
};
