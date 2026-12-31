'use client';

import React from 'react';
import { formatNumber, type KpiSpec } from '@/engine/schema';

interface KpiStripProps<TComputed> {
  kpis: Array<KpiSpec<TComputed>>;
  computed: TComputed;
}

function KpiStripInner<TComputed>({ kpis, computed }: KpiStripProps<TComputed>) {
  return (
    <div
      className={`grid gap-3 ${
        kpis.length >= 4
          ? 'grid-cols-2 lg:grid-cols-4'
          : kpis.length === 3
            ? 'grid-cols-2 sm:grid-cols-3'
            : 'grid-cols-2'
      }`}
    >
      {kpis.map((kpi) => {
        const value = kpi.getValue(computed);
        const delta = kpi.getDeltaLabel ? kpi.getDeltaLabel(computed) : null;
        const toneColor =
          delta?.tone === 'positive'
            ? 'var(--semantic-positive)'
            : delta?.tone === 'negative'
              ? 'var(--semantic-negative)'
              : 'var(--text-muted)';

        return (
          <div
            key={kpi.id}
            className="flex flex-col gap-1.5 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3.5"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <div className="text-[12px] leading-snug text-[var(--text-muted)]">
              {kpi.label}
            </div>
            <div className="font-mono-num text-[22px] sm:text-[26px] font-medium leading-none tracking-tight text-[var(--text-primary)]">
              {formatNumber(value, kpi.format, kpi.precision)}
            </div>
            {delta && (
              <div
                className="font-mono-num text-[11px] leading-tight"
                style={{ color: toneColor }}
              >
                {delta.text}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export const KpiStrip = React.memo(KpiStripInner) as typeof KpiStripInner;
