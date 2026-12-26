import React from 'react';
import { LibraryClient } from '@/components/layout/LibraryClient';

export default function LibraryPage() {
  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
      <header className="mb-8">
        <div className="font-mono-num text-[12px] text-[var(--text-muted)]">
          Personal workspace
        </div>
        <h1 className="mt-1 font-display text-[34px] font-normal tracking-[-0.02em] text-[var(--text-primary)]">
          Study library
        </h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-[var(--text-secondary)]">
          Reopen saved parameter scenarios and track your confidence across the 2027 Level I modules. Works locally in Guest Mode and syncs automatically when signed in.
        </p>
      </header>
      <LibraryClient />
    </div>
  );
}
