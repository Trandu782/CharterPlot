'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { authPort, type AuthUser } from '@/ports/auth.port';
import { AuthDialog } from './AuthDialog';
import { useTheme } from './ThemeProvider';

const NAV_LINKS = [
  { href: '/cfa/level-1', label: 'Level I' },
  { href: '/cfa/level-2', label: 'Level II' },
  { href: '/cfa/level-3', label: 'Level III' },
  { href: '/library', label: 'Library' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [authOpen, setAuthOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    void authPort.getCurrentUser().then(setUser);
  }, []);

  // Hide chrome inside chromeless iframe embeds
  if (pathname?.startsWith('/embed/')) {
    return null;
  }

  return (
    <>
      <header className="relative z-30 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/95 backdrop-blur-sm md:sticky md:top-0">
        <div className="mx-auto flex h-full max-w-[1480px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-[15px] font-medium tracking-[-0.01em] text-[var(--text-primary)]"
            >
              <img
                src="/logo.png"
                alt="CharterPlot logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-[6px] object-contain"
              />
              <span>CharterPlot</span>
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
              {NAV_LINKS.map((link) => {
                const active =
                  pathname === link.href || pathname?.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`rounded-[6px] px-3 py-1.5 text-[13px] transition-colors ${
                      active
                        ? 'bg-[var(--bg-raised)] font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]/60 hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Moon className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={async () => {
                  await authPort.signOut();
                  setUser(null);
                }}
                className="hidden h-8 items-center rounded-[6px] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] sm:inline-flex"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="hidden h-8 items-center rounded-[6px] px-2.5 text-[13px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] sm:inline-flex"
              >
                Sign in
              </button>
            )}

            <Link
              href="/cfa/level-1/fixed-income/bond-price-yield-convexity"
              className="hidden h-8 items-center rounded-[6px] bg-[var(--accent-primary)] px-3 text-[13px] font-medium text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] sm:inline-flex"
            >
              Open studio
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] md:hidden"
            >
              {menuOpen ? (
                <X className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Menu className="h-4 w-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu drawer */}
        {menuOpen && (
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-[6px] px-3 py-2 text-[14px] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  {link.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAuthOpen(true);
                }}
                className="rounded-[6px] px-3 py-2 text-left text-[14px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
              >
                {user ? 'Sign out' : 'Sign in'}
              </button>
            </nav>
          </div>
        )}
      </header>

      <AuthDialog open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  );
}
