'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Compass, Dumbbell, UtensilsCrossed, Gem, CreditCard } from 'lucide-react';
import { useAurelStore } from '@/lib/store';
import { useAuth } from '@/components/QueryProvider';
import { profileQueryKey, useProfileQuery } from '@/lib/queries/useProfile';
import { regimenPlanQueryKey } from '@/lib/queries/useRegimen';
import {
  useWalletQuery,
  formatPC,
  TIER_PRESENTATION,
} from '@/lib/queries/useWallet';
import { CameraUploadModal } from '@/components/CameraUploadModal';
import { OnboardingModal } from '@/components/OnboardingModal';
import { cn } from '@/lib/utils';

const PRIMARY_NAV = [
  {
    href: '/',
    matchPaths: ['/', '/lounge'],
    label: 'The Lounge',
    mobileLabel: 'Lounge',
    icon: Compass,
  },
  {
    href: '/regimen',
    matchPaths: ['/regimen'],
    label: 'The Regimen',
    mobileLabel: 'Regimen',
    icon: Dumbbell,
  },
  {
    href: '/dining',
    matchPaths: ['/dining'],
    label: 'The Dining Ledger',
    mobileLabel: 'Dining',
    icon: UtensilsCrossed,
  },
  {
    href: '/gallery',
    matchPaths: ['/gallery'],
    label: 'The Gallery',
    mobileLabel: 'Gallery',
    icon: Gem,
  },
] as const;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AU';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, userId } = useAuth();
  const { data: profile } = useProfileQuery(userId);
  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
    refetch: refetchWallet,
  } = useWalletQuery(userId);
  const {
    theme,
    member,
    showConciergeModal,
    conciergeInitialMode,
    closeConciergeModal,
    logMeal,
    showOnboardingModal,
    setShowOnboardingModal,
    applyOnboarding,
  } = useAurelStore();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'sandstone') {
      root.classList.add('theme-sandstone');
      root.classList.remove('dark');
    } else {
      root.classList.remove('theme-sandstone');
      root.classList.add('dark');
    }
  }, [theme]);

  // Auto-open Private Intake once when an authenticated member has not completed onboarding
  useEffect(() => {
    if (userId && profile && profile.onboarding_completed === false && pathname !== '/login') {
      setShowOnboardingModal(true);
    }
  }, [userId, profile, pathname, setShowOnboardingModal]);

  // Do not render AppShell chrome on /login
  if (pathname === '/login') {
    return <>{children}</>;
  }

  const displayName =
    profile?.display_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    member.name;
  const displayInitials = getInitials(displayName);

  const isRouteActive = (matchPaths: readonly string[]) =>
    matchPaths.some((p) => (p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(`${p}/`)));

  const isDossierActive = pathname === '/dossier' || pathname.startsWith('/dossier/');

  return (
    <div className="min-h-screen-ios w-full bg-aurel-bg text-aurel-ink flex flex-col lg:flex-row">
      {/* ================================================================
          DESKTOP FIXED LEFT SIDEBAR (>= 1024px) — 240px
         ================================================================ */}
      <aside
        aria-label="Primary Navigation"
        className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-sidebar lg:z-40 bg-aurel-surface border-r border-aurel-border px-5 py-7 justify-between"
      >
        <div className="space-y-8">
          {/* Brand Wordmark */}
          <Link href="/" className="block group focus-visible:outline-none">
            <span className="font-serif text-2xl tracking-luxury text-aurel-ink group-hover:text-aurel-goldHighlight transition-colors duration-300">
              AUREL
            </span>
            <p className="mt-1 text-[10px] uppercase tracking-editorial text-aurel-muted">
              Discipline, beautifully rewarded.
            </p>
          </Link>

          {/* Four Primary Destinations */}
          <nav className="space-y-1.5" aria-label="Main Destinations">
            {PRIMARY_NAV.map((item) => {
              const active = isRouteActive(item.matchPaths);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm transition-all duration-300 ease-aurel border',
                    active
                      ? 'bg-aurel-elevated text-aurel-gold border-aurel-border font-medium shadow-aurel-gold'
                      : 'border-transparent text-aurel-muted hover:text-aurel-ink hover:bg-aurel-elevated/60'
                  )}
                >
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0 transition-colors',
                      active ? 'text-aurel-gold' : 'text-aurel-muted'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Live Black Card Preview + Member Avatar (The Dossier) */}
        <div className="space-y-4">
          {/* Compact Black Card Preview — Live Wallet Balance */}
          <div className="rounded-xl p-3.5 bg-aurel-bg border border-aurel-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-editorial text-aurel-gold font-medium">
                The Black Card
              </span>
              <CreditCard className="w-3.5 h-3.5 text-aurel-gold/80" />
            </div>
            {walletLoading ? (
              <div className="h-5 w-20 rounded bg-aurel-elevated animate-pulse" />
            ) : walletError || !wallet ? (
              <button
                type="button"
                onClick={() => refetchWallet()}
                className="text-left text-xs text-aurel-muted hover:text-aurel-gold transition-colors"
              >
                Unavailable · Tap to retry
              </button>
            ) : (
              <>
                <div
                  data-testid="sidebar-wallet-balance"
                  className="font-serif text-lg text-aurel-ink tabular-figures leading-none"
                >
                  {formatPC(wallet.balance_pc)}{' '}
                  <span className="font-sans text-xs text-aurel-gold">PC</span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-aurel-muted leading-snug">
                  <span data-testid="sidebar-wallet-tier">
                    {TIER_PRESENTATION[wallet.membership_tier]?.label ?? 'Initiate'}
                  </span>
                  <span className="tabular-figures">{wallet.member_code}</span>
                </div>
              </>
            )}
          </div>

          {/* Secondary Navigation: Member Avatar -> The Dossier */}
          <Link
            href="/dossier"
            aria-label="Open The Dossier"
            aria-current={isDossierActive ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 p-2.5 rounded-xl border transition-all duration-300 ease-aurel',
              isDossierActive
                ? 'bg-aurel-elevated border-aurel-gold/50 text-aurel-ink'
                : 'bg-aurel-bg/60 border-aurel-border/70 hover:border-aurel-gold/40 text-aurel-ink'
            )}
          >
            <div className="w-9 h-9 rounded-full bg-aurel-elevated border border-aurel-gold/50 flex items-center justify-center font-serif text-xs font-semibold text-aurel-gold shrink-0">
              {displayInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-aurel-ink truncate">{displayName}</p>
              <p className="text-[10px] uppercase tracking-editorial text-aurel-muted truncate">
                The Dossier
              </p>
            </div>
          </Link>
        </div>
      </aside>

      {/* ================================================================
          TABLET TOP NAVIGATION BAR (768px - 1023px)
         ================================================================ */}
      <header className="hidden md:flex lg:hidden sticky top-0 z-40 items-center justify-between px-6 py-3.5 bg-aurel-surface/95 backdrop-blur-md border-b border-aurel-border">
        <Link href="/" className="font-serif text-xl tracking-luxury text-aurel-ink">
          AUREL
        </Link>

        <nav aria-label="Tablet Primary Navigation" className="flex items-center gap-1.5">
          {PRIMARY_NAV.map((item) => {
            const active = isRouteActive(item.matchPaths);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-all duration-300 ease-aurel border',
                  active
                    ? 'bg-aurel-elevated text-aurel-gold border-aurel-border font-medium'
                    : 'border-transparent text-aurel-muted hover:text-aurel-ink'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <Link
          href="/dossier"
          aria-label="Open The Dossier"
          className={cn(
            'w-9 h-9 rounded-full bg-aurel-elevated border flex items-center justify-center font-serif text-xs font-semibold text-aurel-gold transition-colors',
            isDossierActive ? 'border-aurel-gold shadow-aurel-gold' : 'border-aurel-border hover:border-aurel-gold/60'
          )}
        >
          {displayInitials}
        </Link>
      </header>

      {/* ================================================================
          MOBILE MINIMAL TOP HEADER (< 768px)
         ================================================================ */}
      <header className="flex md:hidden sticky top-0 z-40 items-center justify-between px-4 py-3 bg-aurel-surface/95 backdrop-blur-md border-b border-aurel-border">
        <Link href="/" className="flex flex-col">
          <span className="font-serif text-lg tracking-luxury text-aurel-ink leading-none">
            AUREL
          </span>
          <span className="text-[9px] uppercase tracking-editorial text-aurel-muted mt-0.5">
            Discipline, beautifully rewarded.
          </span>
        </Link>

        <Link
          href="/dossier"
          aria-label="Open The Dossier"
          className={cn(
            'w-9 h-9 rounded-full bg-aurel-elevated border flex items-center justify-center font-serif text-xs font-semibold text-aurel-gold transition-colors',
            isDossierActive ? 'border-aurel-gold shadow-aurel-gold' : 'border-aurel-border'
          )}
        >
          {displayInitials}
        </Link>
      </header>

      {/* ================================================================
          MAIN CONTENT AREA
         ================================================================ */}
      <main className="flex-1 w-full lg:pl-sidebar overflow-x-hidden">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-5 lg:py-8 pb-28 md:pb-10">
          {children}
        </div>
      </main>

      {/* ================================================================
          MOBILE FIXED BOTTOM NAVIGATION (< 768px) — EXACTLY 4 DESTINATIONS
         ================================================================ */}
      <nav
        aria-label="Mobile Primary Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-aurel-surface/95 backdrop-blur-xl border-t border-aurel-border px-2 pt-2 pb-[max(0.65rem,var(--sab))]"
      >
        <div className="grid grid-cols-4 gap-1 max-w-lg mx-auto">
          {PRIMARY_NAV.map((item) => {
            const active = isRouteActive(item.matchPaths);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center min-h-[44px] py-1 rounded-lg transition-colors duration-300 ease-aurel',
                  active ? 'text-aurel-gold' : 'text-aurel-muted hover:text-aurel-ink'
                )}
              >
                <Icon className={cn('w-5 h-5 mb-1', active && 'stroke-[2.25]')} />
                <span className={cn('text-[10px] tracking-wide', active ? 'font-semibold' : 'font-normal')}>
                  {item.mobileLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* GLOBAL MODALS (Dining Concierge / Body Ledger & Private Intake Onboarding) */}
      <CameraUploadModal
        isOpen={showConciergeModal}
        initialMode={conciergeInitialMode}
        onClose={closeConciergeModal}
        onConfirmMeal={(meal) => logMeal(meal)}
      />

      <OnboardingModal
        isOpen={showOnboardingModal}
        initialName={displayName}
        initialTimezone={profile?.timezone || 'UTC'}
        onClose={() => setShowOnboardingModal(false)}
        onComplete={(data) => {
          applyOnboarding(data);
          if (userId) {
            queryClient.invalidateQueries({ queryKey: profileQueryKey(userId) });
            queryClient.invalidateQueries({ queryKey: regimenPlanQueryKey(userId) });
          }
        }}
      />
    </div>
  );
}
