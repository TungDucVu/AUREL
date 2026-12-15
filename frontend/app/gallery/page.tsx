'use client';

import React, { useState } from 'react';
import { CreditCard, Gem, Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/QueryProvider';
import {
  useWalletQuery,
  formatPC,
  TIER_PRESENTATION,
} from '@/lib/queries/useWallet';

const SEVEN_CATEGORIES = [
  { code: '01', name: 'The Leather Gallery', note: 'Handbags, backpacks, wallets, travel bags & leather goods' },
  { code: '02', name: 'The Footwear Gallery', note: 'Sneakers, loafers, boots & dress shoes' },
  { code: '03', name: 'The Wardrobe', note: 'Jackets, polos, shirts, knitwear & tailored clothing' },
  { code: '04', name: 'The Beauty Cabinet', note: 'Skincare, cosmetics, fragrances & grooming' },
  { code: '05', name: 'Horology & Jewelry', note: 'Mechanical watches, rings, bracelets & fine jewelry' },
  { code: '06', name: 'The Accessories Atelier', note: 'Sunglasses, belts, eyewear & fashion accessories' },
  { code: '07', name: 'Objects & Technology', note: 'Headphones, cameras, gadgets & lifestyle objects' },
] as const;

export default function GalleryPage() {
  const [activeView, setActiveView] = useState<'discover' | 'collection'>('discover');
  const { userId } = useAuth();
  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
    refetch: refetchWallet,
  } = useWalletQuery(userId);

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-aurel-border pb-5">
        <div>
          <p className="text-[11px] uppercase tracking-luxury text-aurel-gold">
            Curated Boutique &amp; Personal Archive
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-aurel-ink mt-1">
            The Gallery
          </h1>
          <p className="text-sm text-aurel-muted mt-1.5">
            Spend on your taste. Build your collection.
          </p>
        </div>

        {/* Live Black Card Balance Pill */}
        <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-xl bg-aurel-surface border border-aurel-border self-start sm:self-auto">
          <CreditCard className="w-4 h-4 text-aurel-gold shrink-0" />
          <div className="text-left">
            <p className="text-[10px] uppercase tracking-editorial text-aurel-muted leading-none">
              The Black Card
            </p>
            {walletLoading ? (
              <div className="h-4 w-20 rounded bg-aurel-elevated animate-pulse mt-1" />
            ) : walletError || !wallet ? (
              <button
                type="button"
                onClick={() => refetchWallet()}
                className="text-xs text-aurel-muted hover:text-aurel-gold transition-colors mt-0.5"
              >
                Retry balance
              </button>
            ) : (
              <p
                data-testid="gallery-wallet-balance"
                className="font-serif text-sm text-aurel-ink tabular-figures mt-0.5"
              >
                {formatPC(wallet.balance_pc)}{' '}
                <span className="font-sans text-[11px] text-aurel-gold">PC</span>{' '}
                <span className="font-sans text-[10px] text-aurel-muted">
                  · {TIER_PRESENTATION[wallet.membership_tier]?.label ?? 'Initiate'}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Unified Internal Switcher: Discover | My Collection */}
      <div
        role="tablist"
        aria-label="Gallery Views"
        className="inline-flex p-1 rounded-xl bg-aurel-surface border border-aurel-border"
      >
        <button
          role="tab"
          aria-selected={activeView === 'discover'}
          onClick={() => setActiveView('discover')}
          className={cn(
            'px-5 py-2 rounded-lg text-xs uppercase tracking-editorial transition-all duration-300 ease-aurel',
            activeView === 'discover'
              ? 'bg-aurel-elevated text-aurel-gold font-medium border border-aurel-border'
              : 'text-aurel-muted hover:text-aurel-ink'
          )}
        >
          Discover
        </button>
        <button
          role="tab"
          aria-selected={activeView === 'collection'}
          onClick={() => setActiveView('collection')}
          className={cn(
            'px-5 py-2 rounded-lg text-xs uppercase tracking-editorial transition-all duration-300 ease-aurel',
            activeView === 'collection'
              ? 'bg-aurel-elevated text-aurel-gold font-medium border border-aurel-border'
              : 'text-aurel-muted hover:text-aurel-ink'
          )}
        >
          My Collection (0)
        </button>
      </div>

      {activeView === 'discover' ? (
        <section className="space-y-6">
          <div className="rounded-editorial bg-aurel-surface border border-aurel-border p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <Gem className="w-5 h-5 text-aurel-gold shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif text-xl text-aurel-ink">
                  Seven Curated Galleries — Launching in Phase 3
                </h2>
                <p className="text-sm text-aurel-muted mt-1.5 max-w-2xl leading-relaxed">
                  The Gallery catalog, Prestige Credit acquisitions, and Limited Edition releases will open once The Black Card ledger is live in Phase 2 and catalog curation completes in Phase 3.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SEVEN_CATEGORIES.map((cat) => (
              <div
                key={cat.code}
                className="aurel-card aurel-card-hover rounded-card p-5 flex flex-col justify-between min-h-[132px]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-luxury text-aurel-gold tabular-figures">
                    {cat.code}
                  </span>
                  <span className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                    Phase 3
                  </span>
                </div>
                <div className="mt-4">
                  <h3 className="font-serif text-lg text-aurel-ink">{cat.name}</h3>
                  <p className="text-xs text-aurel-muted mt-1 leading-relaxed">
                    {cat.note}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <section className="rounded-editorial bg-aurel-surface border border-aurel-border p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-aurel-elevated border border-aurel-border flex items-center justify-center mx-auto text-aurel-gold">
            <Layers className="w-5 h-5" />
          </div>
          <h2 className="font-serif text-2xl text-aurel-ink">My Collection</h2>
          <p className="text-sm text-aurel-muted max-w-md mx-auto leading-relaxed">
            Your collection awaits its first piece. Explore Discover to acquire an object that reflects your discipline.
          </p>
          <p className="text-[11px] uppercase tracking-editorial text-aurel-gold/80 pt-2">
            Ownership archive activates alongside Phase 3 acquisitions
          </p>
        </section>
      )}
    </div>
  );
}
