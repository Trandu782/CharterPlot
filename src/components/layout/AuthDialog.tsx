'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { authPort } from '@/ports/auth.port';

interface AuthDialogProps {
  open: boolean;
  onClose: () => void;
}

export function AuthDialog({ open, onClose }: AuthDialogProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const configured = authPort.isConfigured();

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    setStatus(null);
    const res = await authPort.signInWithMagicLink(email.trim());
    setBusy(false);
    setStatus(
      res.ok
        ? 'Check your email for a sign-in link.'
        : res.error ?? 'Unable to send sign-in link.',
    );
  };

  const handleGoogle = async () => {
    setBusy(true);
    const res = await authPort.signInWithGoogle();
    if (!res.ok) {
      setBusy(false);
      setStatus(res.error ?? 'Unable to start Google sign-in.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to sync your study library"
    >
      <div
        className="w-full max-w-md rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6"
        style={{ boxShadow: 'var(--shadow-popover)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-[22px] font-normal text-[var(--text-primary)]">
              Sync your study library
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
              Level I visualizers remain completely open without an account. Sign in optionally to sync saved scenarios and progress across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="rounded-[6px] p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {!configured ? (
          <div className="mt-5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            Running in local Guest Mode. Saved scenarios and module progress are stored safely in your browser. Add Supabase credentials to <code className="font-mono-num text-[12px] text-[var(--text-primary)]">.env.local</code> to enable cloud sync and OAuth.
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-3">
            <form onSubmit={handleMagicLink} className="flex flex-col gap-2.5">
              <label htmlFor="auth-email" className="text-[13px] font-medium text-[var(--text-primary)]">
                Email magic link
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="candidate@example.com"
                className="h-10 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                disabled={busy}
                className="h-10 rounded-[8px] bg-[var(--accent-primary)] px-4 text-[13px] font-medium text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                Send sign-in link
              </button>
            </form>

            <div className="my-1 flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border-hairline)]" />
              <span>or</span>
              <span className="h-px flex-1 bg-[var(--border-hairline)]" />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="h-10 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-50"
            >
              Continue with Google
            </button>

            {status && (
              <p className="rounded-[6px] bg-[var(--bg-raised)] px-3 py-2 text-[12px] text-[var(--text-primary)]">
                {status}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
