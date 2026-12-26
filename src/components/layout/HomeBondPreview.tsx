'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  computeBondAnalytics,
  DEFAULT_BOND_PARAMS,
  type BondParams,
} from '@/math/fixed-income/bond-pricing';
import { BondConvexityChart } from '@/visualizers/fi-bond-convexity/BondConvexityChart';

export function HomeBondPreview() {
  const [params, setParams] = useState<BondParams>({
    ...DEFAULT_BOND_PARAMS,
    maturityYears: 14,
    yieldShockBps: 200,
    couponRate: 0.04,
    ytm: 0.055,
  });

  const computed = useMemo(() => computeBondAnalytics(params), [params]);

  const shockPct = ((params.yieldShockBps + 350) / 700) * 100;
  const matPct = ((params.maturityYears - 2) / 28) * 100;

  return (
    <div
      className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6"
      style={{ boxShadow: 'var(--shadow-card)' }}
    >
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
        <div>
          <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
            Vol. 6 · Fixed Income · LM 12
          </div>
          <h2 className="font-display text-[20px] font-normal text-[var(--text-primary)]">
            Bond price–yield convexity
          </h2>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-[var(--text-muted)]">Convexity benefit</div>
          <div className="font-mono-num text-[18px] font-medium text-[var(--semantic-positive)]">
            +${computed.convexityDollarGain.toFixed(2)}
          </div>
        </div>
      </div>

      <BondConvexityChart
        params={params}
        computed={computed}
        viewMode="primary-2d"
        activeOverlays={[]}
        onChangeParams={(partial) =>
          setParams((prev) => ({
            ...prev,
            ...(partial as BondParams),
          }))
        }
        height={290}
      />

      <div className="mt-4 grid grid-cols-1 gap-4 border-t border-[var(--border-hairline)] pt-4 sm:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-[12px]">
            <label htmlFor="hero-shock" className="text-[var(--text-secondary)]">
              Yield shock (Δy)
            </label>
            <span className="font-mono-num text-[var(--text-primary)]">
              {params.yieldShockBps > 0 ? '+' : ''}
              {params.yieldShockBps} bps
            </span>
          </div>
          <input
            id="hero-shock"
            type="range"
            className="studio-slider"
            min={-350}
            max={350}
            step={25}
            value={params.yieldShockBps}
            style={{ '--slider-pct': `${shockPct}%` } as React.CSSProperties}
            onChange={(e) =>
              setParams((prev) => ({ ...prev, yieldShockBps: Number(e.target.value) }))
            }
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-[12px]">
            <label htmlFor="hero-mat" className="text-[var(--text-secondary)]">
              Maturity (T)
            </label>
            <span className="font-mono-num text-[var(--text-primary)]">
              {params.maturityYears.toFixed(0)} yrs
            </span>
          </div>
          <input
            id="hero-mat"
            type="range"
            className="studio-slider"
            min={2}
            max={30}
            step={1}
            value={params.maturityYears}
            style={{ '--slider-pct': `${matPct}%` } as React.CSSProperties}
            onChange={(e) =>
              setParams((prev) => ({ ...prev, maturityYears: Number(e.target.value) }))
            }
          />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-[12px]">
        <span className="font-mono-num text-[var(--text-muted)]">
          AnnModDur {computed.modifiedDuration.toFixed(2)} · Convexity {computed.convexity.toFixed(1)}
        </span>
        <Link
          href="/cfa/level-1/fixed-income/bond-price-yield-convexity"
          className="inline-flex items-center gap-1 font-medium text-[var(--accent-primary)] hover:underline"
        >
          Full studio
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
        </Link>
      </div>
    </div>
  );
}
