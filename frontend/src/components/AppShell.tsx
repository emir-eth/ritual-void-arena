'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { AppFooter } from '@/components/shell/AppFooter';
import { RitualPreloader } from '@/components/shell/RitualPreloader';
import { SafetyNoticeDialog } from '@/components/shell/SafetyNoticeDialog';
import { TopBar } from '@/components/shell/TopBar';
import { usePathname } from 'next/navigation';
import { ritualChain } from '@/lib/chain';
import { hasContractsConfigured } from '@/lib/contracts';

function NavIcon({
  kind,
  active,
}: {
  kind: 'dashboard' | 'create' | 'activity' | 'tokens' | 'leaderboard' | 'watchlist';
  active: boolean;
}) {
  const stroke = active ? 'rgba(226, 232, 240, 0.95)' : 'rgba(148, 163, 184, 0.9)';
  const common = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke, strokeWidth: 1.7 };
  if (kind === 'dashboard') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M4 12a8 8 0 1 1 16 0" />
        <path d="M12 12l4-4" />
        <path d="M12 12v8" />
      </svg>
    );
  }
  if (kind === 'create') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M12 2v4" />
        <path d="M12 18v4" />
        <path d="M4.93 4.93l2.83 2.83" />
        <path d="M16.24 16.24l2.83 2.83" />
        <path d="M2 12h4" />
        <path d="M18 12h4" />
        <path d="M4.93 19.07l2.83-2.83" />
        <path d="M16.24 7.76l2.83-2.83" />
        <path d="M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8Z" />
      </svg>
    );
  }
  if (kind === 'activity') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M4 19V5" />
        <path d="M4 19h16" />
        <path d="M7 15l3-4 3 2 4-6" />
        <path d="M17 7h2v2" />
      </svg>
    );
  }
  if (kind === 'tokens') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M8 6h12" />
        <path d="M8 12h12" />
        <path d="M8 18h8" />
        <path d="M4 6h.01" />
        <path d="M4 12h.01" />
        <path d="M4 18h.01" />
      </svg>
    );
  }
  if (kind === 'watchlist') {
    return (
      <svg {...common} aria-hidden="true">
        <path d="M6 4h12v16l-6-3-6 3V4Z" />
        <path d="M9 9h6" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden="true">
      <path d="M7 7h10" />
      <path d="M7 12h10" />
      <path d="M7 17h10" />
      <path d="M5 6.5v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-11a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2Z" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [safetyOpen, setSafetyOpen] = useState(false);
  const connectAfterSafetyRef = useRef<(() => void) | null>(null);
  const pathname = usePathname();

  const gateConnectWallet = useCallback((proceed: () => void) => {
    connectAfterSafetyRef.current = proceed;
    setSafetyOpen(true);
  }, []);

  const dismissSafetyNotice = useCallback(() => {
    setSafetyOpen(false);
    const run = connectAfterSafetyRef.current;
    connectAfterSafetyRef.current = null;
    if (run) queueMicrotask(() => run());
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col bg-[color:var(--ritual-void)] text-slate-200">
      <RitualPreloader />
      <SafetyNoticeDialog open={safetyOpen} onDismiss={dismissSafetyNotice} />
      <TopBar gateConnectWallet={gateConnectWallet} />

      {/* Dashboard layout */}
      <div className="flex min-h-0 flex-1 flex-col w-full px-4 py-6 md:px-0">
        {/* Mobile: top dashboard tabs */}
        <nav className="mb-6 md:hidden">
          <div className="arena-card p-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { href: '/', label: 'Dashboard', desc: 'Arena overview' },
                { href: '/create', label: 'Create', desc: 'Forge an arena token' },
                { href: '/tokens', label: 'Tokens', desc: 'All arena tokens' },
                { href: '/activity', label: 'Activity', desc: 'Live feed' },
                { href: '/leaderboard', label: 'Leaderboard', desc: 'Rankings' },
                { href: '/watchlist', label: 'Watchlist', desc: 'Pinned tokens' },
              ].map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={[
                      'group rounded-xl border px-4 py-3 transition-colors',
                      active
                        ? 'border-white/16 bg-white/[0.06]'
                        : 'border-white/8 bg-black/20 hover:border-white/14 hover:bg-white/[0.04]',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-100">{item.label}</div>
                        <div className="mt-0.5 truncate text-xs text-slate-500">{item.desc}</div>
                      </div>
                      {active ? (
                        <div
                          className="shrink-0 rounded-lg border border-violet-300/20 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-violet-100/90"
                          aria-hidden="true"
                        >
                          Active
                        </div>
                      ) : null}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Desktop/tablet: fixed left sidebar like real dashboards */}
        <aside className="hidden md:block">
          <div className="fixed left-0 top-[7.75rem] h-[calc(100vh-7.75rem)] w-[260px] lg:w-[280px]">
            <div className="h-full border-r border-white/[0.06] bg-[#05050a]/72 backdrop-blur-2xl">
              <div className="arena-noise" aria-hidden="true" />
              <div className="relative flex h-full flex-col pt-4 p-4 lg:pt-5 lg:p-6">
                <div className="space-y-3">
                  {[
                    { href: '/', label: 'Dashboard', desc: 'Arena overview', icon: 'dashboard' as const },
                    { href: '/create', label: 'Create', desc: 'Forge an arena token', icon: 'create' as const },
                    { href: '/tokens', label: 'Tokens', desc: 'All arena tokens', icon: 'tokens' as const },
                    { href: '/activity', label: 'Activity', desc: 'Live feed', icon: 'activity' as const },
                    { href: '/leaderboard', label: 'Leaderboard', desc: 'Rankings', icon: 'leaderboard' as const },
                    { href: '/watchlist', label: 'Watchlist', desc: 'Pinned tokens', icon: 'watchlist' as const },
                  ].map((item) => {
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={[
                          'group relative block rounded-2xl border px-4 py-4 transition-colors',
                          active
                            ? 'border-white/16 bg-white/[0.06]'
                            : 'border-white/8 bg-black/25 hover:border-white/14 hover:bg-white/[0.04]',
                        ].join(' ')}
                      >
                        {active ? (
                          <div
                            className="absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full bg-gradient-to-b from-violet-400/70 via-cyan-300/40 to-transparent"
                            aria-hidden="true"
                          />
                        ) : null}

                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="mt-0.5 shrink-0 rounded-xl border border-white/10 bg-black/25 p-2">
                              <NavIcon kind={item.icon} active={active} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-100">{item.label}</div>
                              <div className="mt-1 truncate text-xs text-slate-500">{item.desc}</div>
                            </div>
                          </div>
                          {active ? (
                            <div
                              className="mt-0.5 shrink-0 rounded-lg border border-violet-300/20 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-violet-100/90"
                              aria-hidden="true"
                            >
                              Active
                            </div>
                          ) : null}
                        </div>
                      </Link>
                    );
                  })}
                </div>

                <div className="mt-auto pt-5">
                  <div className="rounded-2xl border border-white/8 bg-black/20 px-4 py-3">
                    <div className="flex items-center justify-between gap-4 text-xs text-slate-400">
                      <span className="font-mono uppercase tracking-[0.22em]">Chain</span>
                      <span className="font-mono text-slate-200">{ritualChain.id}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-4 text-xs text-slate-400">
                      <span className="font-mono uppercase tracking-[0.22em]">Contracts</span>
                      <span className="font-mono text-slate-200">{hasContractsConfigured() ? 'OK' : 'Missing'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <main className="min-w-0 md:pl-[260px] lg:pl-[280px]">
          <div className="mx-auto w-full max-w-6xl md:px-6 lg:px-10 py-2 md:py-5">
            {children}
          </div>
        </main>
      </div>

      <AppFooter />
    </div>
  );
}

