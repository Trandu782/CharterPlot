'use client';

import React, { useState } from 'react';
import { Check } from 'lucide-react';

interface WaitlistFormProps {
  interestedIn: 'level-2' | 'level-3' | 'pro';
}

export function WaitlistForm({ interestedIn }: WaitlistFormProps) {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), interestedIn }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (res.ok && data.ok) {
        setSubmitted(true);
        setMessage(data.message ?? 'Added to the release notification list.');
      } else {
        setMessage(data.message ?? 'Unable to record email. Please try again.');
      }
    } catch {
      setMessage('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-[13px] text-[var(--text-primary)]">
        <Check className="h-4 w-4 text-[var(--semantic-positive)]" strokeWidth={1.5} />
        <span>{message}</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-md flex-col gap-2.5 sm:flex-row">
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        aria-label="Email address for release notifications"
        className="h-10 flex-1 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
      />
      <button
        type="submit"
        disabled={busy}
        className="h-10 shrink-0 rounded-[8px] bg-[var(--accent-primary)] px-4 text-[13px] font-medium text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
      >
        Notify me
      </button>
      {message && <p className="text-[12px] text-[var(--semantic-negative)] sm:col-span-2">{message}</p>}
    </form>
  );
}
