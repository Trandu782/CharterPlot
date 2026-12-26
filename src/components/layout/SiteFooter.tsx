'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function SiteFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith('/embed/')) return null;

  return (
    <footer className="mt-16 border-t border-[var(--border-hairline)] bg-[var(--bg-page)]">
      <div className="mx-auto flex max-w-[1480px] flex-col gap-3 px-4 py-8 text-[12px] leading-relaxed text-[var(--text-muted)] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="max-w-[78ch] space-y-1">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">
            CharterPlot · CFA math, made visible
          </div>
          <p>
            CFA® and Chartered Financial Analyst® are registered trademarks owned by CFA Institute. This independent educational tool is not affiliated with, endorsed by, or sponsored by CFA Institute. All explanatory prose, interactive plots, and numerical presets are original.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link href="/cfa/level-1" className="hover:text-[var(--text-primary)]">
            2027 Level I
          </Link>
          <Link href="/library" className="hover:text-[var(--text-primary)]">
            Library
          </Link>
        </div>
      </div>
    </footer>
  );
}
