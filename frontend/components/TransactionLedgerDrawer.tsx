'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
  ReceiptText,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useLedgerQuery,
  ledgerBaseQueryKey,
  LedgerFilter,
  LEDGER_SOURCE_LABELS,
  LEDGER_DEFAULT_PAGE_SIZE,
} from '@/lib/queries/useLedger';
import {
  UserWallet,
  walletQueryKey,
  formatPC,
  TIER_PRESENTATION,
} from '@/lib/queries/useWallet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface TransactionLedgerDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | null;
  wallet: UserWallet | null | undefined;
  timezone?: string;
}

const FILTER_OPTIONS: { value: LedgerFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'earn', label: 'Earned' },
  { value: 'spend', label: 'Acquisitions' },
];

function formatLedgerTimestamp(iso: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timeZone || 'UTC',
    }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    }).format(new Date(iso));
  }
}

export const TransactionLedgerDrawer: React.FC<TransactionLedgerDrawerProps> = ({
  open,
  onOpenChange,
  userId,
  wallet,
  timezone = 'UTC',
}) => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [page, setPage] = useState<number>(0);

  const { data, isLoading, isError, isFetching, refetch } = useLedgerQuery(
    userId,
    filter,
    page,
    LEDGER_DEFAULT_PAGE_SIZE,
    open
  );

  const handleFilterChange = (nextFilter: LedgerFilter) => {
    setFilter(nextFilter);
    setPage(0);
  };

  const handleRefresh = async () => {
    if (!userId) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: walletQueryKey(userId) }),
      queryClient.invalidateQueries({ queryKey: ledgerBaseQueryKey(userId) }),
    ]);
  };

  const totalPages = data
    ? Math.max(1, Math.ceil(data.totalCount / data.pageSize))
    : 1;

  const tierLabel = wallet
    ? (TIER_PRESENTATION[wallet.membership_tier]?.label ?? 'Initiate')
    : null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content
          aria-label="Transaction Ledger"
          data-testid="transaction-ledger-drawer"
          className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-aurel-bg border-l border-aurel-border shadow-aurel-card flex flex-col focus:outline-none"
        >
          {/* Header */}
          <div className="px-6 py-5 border-b border-aurel-border flex items-start justify-between gap-4 bg-aurel-surface">
            <div>
              <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
                The Black Card Statement
              </p>
              <Dialog.Title className="font-serif text-2xl text-aurel-ink mt-0.5">
                Transaction Ledger
              </Dialog.Title>
              <Dialog.Description className="text-xs text-aurel-muted mt-1">
                Immutable record of settled Prestige Credits and Gallery acquisitions.
              </Dialog.Description>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRefresh}
                disabled={isFetching}
                aria-label="Refresh Transaction Ledger"
                data-testid="ledger-refresh-btn"
                className="px-2 text-aurel-muted hover:text-aurel-gold"
              >
                <RefreshCw className={cn('w-4 h-4', isFetching && 'animate-spin')} />
              </Button>
              <Dialog.Close asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Close Transaction Ledger"
                  className="px-2 text-aurel-muted hover:text-aurel-ink"
                >
                  <X className="w-4 h-4" />
                </Button>
              </Dialog.Close>
            </div>
          </div>

          {/* Live Wallet Summary Strip */}
          {wallet && (
            <div className="px-6 py-4 border-b border-aurel-border bg-aurel-surface/50 flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                  Available Balance
                </p>
                <p className="font-serif text-xl text-aurel-ink tabular-figures mt-0.5">
                  {formatPC(wallet.balance_pc)}{' '}
                  <span className="text-xs font-sans text-aurel-gold">PC</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                  {tierLabel}
                </p>
                <p className="text-xs text-aurel-ink tabular-figures mt-0.5">
                  {wallet.member_code}
                </p>
              </div>
            </div>
          )}

          {/* Filter Pills */}
          <div className="px-6 py-3.5 border-b border-aurel-border flex items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter Ledger Entries"
              className="inline-flex p-1 rounded-lg bg-aurel-surface border border-aurel-border"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = filter === opt.value;
                return (
                  <button
                    key={opt.value}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    data-testid={`ledger-filter-${opt.value}`}
                    onClick={() => handleFilterChange(opt.value)}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-[11px] uppercase tracking-editorial transition-colors',
                      active
                        ? 'bg-aurel-elevated text-aurel-gold font-medium border border-aurel-border'
                        : 'text-aurel-muted hover:text-aurel-ink'
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {data && (
              <span
                data-testid="ledger-total-count"
                className="text-[11px] text-aurel-muted tabular-figures"
              >
                {data.totalCount} {data.totalCount === 1 ? 'entry' : 'entries'}
              </span>
            )}
          </div>

          {/* Ledger Entries Body */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {isLoading ? (
              <div className="space-y-3" aria-busy="true">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl border border-aurel-border bg-aurel-surface flex items-center justify-between gap-3"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="h-3.5 w-36 rounded bg-aurel-elevated animate-pulse" />
                      <div className="h-2.5 w-48 rounded bg-aurel-elevated/70 animate-pulse" />
                    </div>
                    <div className="h-4 w-16 rounded bg-aurel-elevated animate-pulse" />
                  </div>
                ))}
              </div>
            ) : isError ? (
              <div className="rounded-xl border border-aurel-border bg-aurel-surface p-6 text-center space-y-3 mt-4">
                <AlertCircle className="w-5 h-5 text-aurel-gold mx-auto" />
                <p className="text-sm font-medium text-aurel-ink">
                  Unable to load ledger entries.
                </p>
                <p className="text-xs text-aurel-muted">
                  Please check your connection and retry.
                </p>
                <Button variant="outline" size="sm" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : !data || data.entries.length === 0 ? (
              <div
                data-testid="ledger-empty-state"
                className="rounded-editorial border border-aurel-border bg-aurel-surface p-8 text-center space-y-2.5 mt-4"
              >
                <ReceiptText className="w-6 h-6 text-aurel-gold/80 mx-auto" />
                <p className="font-serif text-lg text-aurel-ink">
                  {filter === 'spend'
                    ? 'No acquisitions recorded yet.'
                    : 'Your ledger awaits its first entry.'}
                </p>
                <p className="text-xs text-aurel-muted max-w-xs mx-auto leading-relaxed">
                  {filter === 'spend'
                    ? 'Pieces acquired in The Gallery will appear here with their settled Prestige Credit amounts.'
                    : 'Settle your daily obligations across The Regimen and The Dining Ledger to begin accumulating Prestige Credits.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-2.5" data-testid="ledger-entry-list">
                {data.entries.map((entry) => {
                  const isEarn = entry.entry_type === 'earn';
                  const sourceLabel =
                    LEDGER_SOURCE_LABELS[entry.source_type] ?? entry.source_type;

                  return (
                    <li
                      key={entry.id}
                      data-testid="ledger-entry-row"
                      data-entry-id={entry.id}
                      className="p-4 rounded-xl border border-aurel-border bg-aurel-surface hover:border-aurel-gold/30 transition-colors flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={cn(
                            'w-8 h-8 rounded-full border flex items-center justify-center shrink-0 mt-0.5',
                            isEarn
                              ? 'border-aurel-gold/35 bg-aurel-gold/10 text-aurel-gold'
                              : 'border-aurel-border bg-aurel-elevated text-aurel-muted'
                          )}
                        >
                          {isEarn ? (
                            <ArrowDownLeft className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-aurel-ink truncate">
                            {sourceLabel}
                          </p>
                          <p className="text-xs text-aurel-muted mt-0.5 line-clamp-2">
                            {entry.description}
                          </p>
                          <p className="text-[10px] text-aurel-muted/80 mt-1.5 tabular-figures">
                            {formatLedgerTimestamp(entry.created_at, timezone)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={cn(
                            'text-sm font-medium tabular-figures',
                            isEarn ? 'text-aurel-goldHighlight' : 'text-aurel-ink'
                          )}
                        >
                          {isEarn ? '+' : '−'}
                          {formatPC(entry.amount_pc)} PC
                        </p>
                        <p className="text-[10px] text-aurel-muted mt-1 tabular-figures">
                          Bal {formatPC(entry.balance_after_pc)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Stable Pagination Footer */}
          {data && data.totalCount > data.pageSize && (
            <div className="px-6 py-3.5 border-t border-aurel-border bg-aurel-surface flex items-center justify-between gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasPrevPage || isFetching}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                data-testid="ledger-prev-page"
                className="gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </Button>

              <span
                data-testid="ledger-page-indicator"
                className="text-xs text-aurel-muted tabular-figures"
              >
                Page {page + 1} of {totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                disabled={!data.hasNextPage || isFetching}
                onClick={() => setPage((p) => p + 1)}
                data-testid="ledger-next-page"
                className="gap-1"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
