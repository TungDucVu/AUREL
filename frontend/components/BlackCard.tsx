'use client';

import React from 'react';
import { CreditCard, ReceiptText, RefreshCw, AlertCircle } from 'lucide-react';
import {
  UserWallet,
  TIER_PRESENTATION,
  getTierProgress,
  formatPC,
} from '@/lib/queries/useWallet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface BlackCardProps {
  memberName: string;
  wallet: UserWallet | null | undefined;
  isLoading: boolean;
  isError: boolean;
  isFetching?: boolean;
  onRetry: () => void;
  onOpenLedger: () => void;
}

export const BlackCard: React.FC<BlackCardProps> = ({
  memberName,
  wallet,
  isLoading,
  isError,
  isFetching = false,
  onRetry,
  onOpenLedger,
}) => {
  if (isLoading) {
    return (
      <section
        aria-label="The Black Card Loading"
        aria-busy="true"
        className="relative overflow-hidden rounded-editorial border border-aurel-border bg-gradient-to-br from-[#1E1612] via-[#140E0B] to-[#0D0907] p-6 shadow-aurel-card aspect-[1.586/1] flex flex-col justify-between"
      >
        <div className="flex items-start justify-between">
          <div className="space-y-1.5">
            <div className="h-5 w-20 rounded bg-aurel-elevated animate-pulse" />
            <div className="h-2.5 w-24 rounded bg-aurel-elevated/70 animate-pulse" />
          </div>
          <div className="h-5 w-20 rounded-full bg-aurel-elevated animate-pulse" />
        </div>
        <div className="space-y-2 my-auto">
          <div className="h-2.5 w-36 rounded bg-aurel-elevated/70 animate-pulse" />
          <div className="h-9 w-40 rounded bg-aurel-elevated animate-pulse" />
        </div>
        <div className="flex items-end justify-between pt-3 border-t border-aurel-gold/15">
          <div className="h-3.5 w-28 rounded bg-aurel-elevated animate-pulse" />
          <div className="h-3.5 w-24 rounded bg-aurel-elevated animate-pulse" />
        </div>
      </section>
    );
  }

  if (isError || !wallet) {
    return (
      <section
        aria-label="The Black Card Unavailable"
        className="relative overflow-hidden rounded-editorial border border-aurel-border bg-gradient-to-br from-[#1E1612] via-[#140E0B] to-[#0D0907] p-6 shadow-aurel-card min-h-[210px] flex flex-col justify-between gap-4"
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="font-serif text-lg tracking-luxury text-aurel-beige">
              AUREL
            </span>
            <p className="text-[9px] uppercase tracking-editorial text-aurel-taupe mt-0.5">
              The Black Card
            </p>
          </div>
          <AlertCircle className="w-4 h-4 text-aurel-gold" />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-aurel-beige">
            Unable to load your Black Card balance.
          </p>
          <p className="text-xs text-aurel-taupe leading-relaxed">
            Your Prestige Credits remain safely stored in the ledger. Retry to synchronize your balance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            disabled={isFetching}
            className="gap-1.5 border-aurel-gold/40 text-aurel-beige hover:bg-aurel-gold/10"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
            <span>Retry Balance</span>
          </Button>
        </div>
      </section>
    );
  }

  // Strictly read database-owned membership_tier (never override in frontend logic)
  const tierMeta =
    TIER_PRESENTATION[wallet.membership_tier] ?? TIER_PRESENTATION.initiate;
  const progress = getTierProgress(
    wallet.membership_tier,
    wallet.lifetime_earned_pc
  );

  return (
    <div className="space-y-3">
      <section
        aria-label="The Black Card"
        data-testid="black-card"
        className={cn(
          'relative overflow-hidden rounded-editorial border bg-gradient-to-br p-6 shadow-aurel-card aspect-[1.586/1] flex flex-col justify-between transition-colors duration-300',
          tierMeta.cardSurfaceClass
        )}
      >
        {/* Subtle metallic gold ambient sheen */}
        <div className="pointer-events-none absolute -top-20 -right-16 w-60 h-60 rounded-full bg-aurel-gold/12 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 w-52 h-52 rounded-full bg-aurel-gold/6 blur-3xl" />

        {/* Top Row: Wordmark + Database-Owned Membership Tier */}
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <span className="font-serif text-lg tracking-luxury text-aurel-beige">
              AUREL
            </span>
            <p className="text-[9px] uppercase tracking-editorial text-aurel-taupe mt-0.5">
              The Black Card
            </p>
          </div>

          <span
            data-testid="black-card-tier"
            className={cn(
              'px-2.5 py-1 rounded-full border text-[9px] uppercase tracking-editorial font-medium shrink-0',
              tierMeta.badgeClass
            )}
          >
            {tierMeta.label}
          </span>
        </div>

        {/* Center: Available Prestige Credits */}
        <div className="relative z-10 my-auto py-2">
          <p className="text-[10px] uppercase tracking-editorial text-aurel-taupe">
            Available Prestige Credits
          </p>
          <p
            data-testid="black-card-balance"
            className="font-serif text-3xl sm:text-4xl text-aurel-beige tabular-figures mt-1 leading-none"
          >
            {formatPC(wallet.balance_pc)}{' '}
            <span className="text-base sm:text-lg text-aurel-gold font-sans font-medium tracking-editorial">
              PC
            </span>
          </p>

          {/* Subtle Tier Progression Indicator (Presentation Only) */}
          <div className="mt-3 max-w-[260px]">
            <div className="h-1 w-full rounded-full bg-aurel-beige/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-aurel-gold to-aurel-goldHighlight transition-all duration-500 ease-aurel"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
            <p className="text-[10px] text-aurel-taupe mt-1 tabular-figures">
              {progress.nextTierLabel && progress.remainingPc !== null
                ? `${formatPC(progress.remainingPc)} PC lifetime to ${progress.nextTierLabel}`
                : `Highest Standing · ${formatPC(wallet.lifetime_earned_pc)} PC lifetime`}
            </p>
          </div>
        </div>

        {/* Bottom Row: Cardholder + Member Code */}
        <div className="relative z-10 flex items-end justify-between gap-3 pt-3 border-t border-aurel-gold/15">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-editorial text-aurel-beige font-medium truncate">
              {memberName}
            </p>
            <p className="text-[9px] uppercase tracking-editorial text-aurel-taupe mt-0.5 tabular-figures">
              Lifetime {formatPC(wallet.lifetime_earned_pc)} PC
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-aurel-gold/90 shrink-0">
            <CreditCard className="w-4 h-4" />
            <span
              data-testid="black-card-member-code"
              className="text-[10px] tracking-luxury tabular-figures font-medium"
            >
              {wallet.member_code}
            </span>
          </div>
        </div>
      </section>

      {/* Card Action Bar: Transaction Ledger + Explicit Refresh */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onOpenLedger}
          data-testid="open-ledger-btn"
          className="flex-1 justify-between bg-aurel-surface border-aurel-border hover:border-aurel-gold/40"
        >
          <span className="flex items-center gap-2">
            <ReceiptText className="w-3.5 h-3.5 text-aurel-gold" />
            <span>Transaction Ledger</span>
          </span>
          <span className="text-[10px] uppercase tracking-editorial text-aurel-muted">
            Inspect
          </span>
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={onRetry}
          disabled={isFetching}
          aria-label="Refresh Black Card Balance"
          data-testid="refresh-wallet-btn"
          className="px-2.5 text-aurel-muted hover:text-aurel-gold"
        >
          <RefreshCw className={cn('w-3.5 h-3.5', isFetching && 'animate-spin')} />
        </Button>
      </div>
    </div>
  );
};
