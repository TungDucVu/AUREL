'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export type MembershipTier = 'initiate' | 'patron' | 'connoisseur' | 'noir_reserve';

export interface UserWallet {
  user_id: string;
  member_code: string;
  balance_pc: number;
  lifetime_earned_pc: number;
  membership_tier: MembershipTier;
  current_streak: number;
  best_streak: number;
  streak_started_date: string | null;
  last_streak_activity_date: string | null;
  last_workout_reward_date: string | null;
  last_nutrition_reward_date: string | null;
  last_discipline_bonus_date: string | null;
  last_weekly_objective_iso: string | null;
  last_monthly_body_ym: string | null;
  updated_at: string;
}

export interface TierPresentation {
  label: string;
  nextTierLabel: string | null;
  floorPc: number;
  nextThresholdPc: number | null;
  cardSurfaceClass: string;
  badgeClass: string;
}

/**
 * Presentation metadata keyed strictly by the database-owned `membership_tier`.
 * Thresholds mirror deployed SQL `202612150004_economy_rpcs_and_grants.sql`
 * and are used ONLY for progress-bar display — never to override `membership_tier`.
 */
export const TIER_PRESENTATION: Record<MembershipTier, TierPresentation> = {
  initiate: {
    label: 'Initiate',
    nextTierLabel: 'Patron',
    floorPc: 0,
    nextThresholdPc: 5000,
    cardSurfaceClass:
      'from-[#1E1612] via-[#140E0B] to-[#0D0907] border-aurel-gold/30',
    badgeClass:
      'border-aurel-gold/30 bg-aurel-gold/10 text-aurel-goldHighlight',
  },
  patron: {
    label: 'Patron',
    nextTierLabel: 'Connoisseur',
    floorPc: 5000,
    nextThresholdPc: 20000,
    cardSurfaceClass:
      'from-[#261B14] via-[#17100C] to-[#0E0A08] border-aurel-gold/45',
    badgeClass:
      'border-aurel-gold/45 bg-aurel-gold/15 text-aurel-goldHighlight',
  },
  connoisseur: {
    label: 'Connoisseur',
    nextTierLabel: 'Noir Reserve',
    floorPc: 20000,
    nextThresholdPc: 50000,
    cardSurfaceClass:
      'from-[#2D2016] via-[#1A120D] to-[#0C0806] border-aurel-goldHighlight/50',
    badgeClass:
      'border-aurel-goldHighlight/50 bg-aurel-gold/20 text-aurel-goldHighlight',
  },
  noir_reserve: {
    label: 'Noir Reserve',
    nextTierLabel: null,
    floorPc: 50000,
    nextThresholdPc: null,
    cardSurfaceClass:
      'from-[#18120E] via-[#0E0A08] to-[#070504] border-aurel-goldHighlight/70',
    badgeClass:
      'border-aurel-goldHighlight/65 bg-aurel-goldHighlight/20 text-aurel-goldHighlight',
  },
};

export function getTierProgress(
  tier: MembershipTier,
  lifetimeEarnedPc: number
): { pct: number; remainingPc: number | null; nextTierLabel: string | null } {
  const meta = TIER_PRESENTATION[tier] ?? TIER_PRESENTATION.initiate;
  if (meta.nextThresholdPc === null) {
    return { pct: 100, remainingPc: null, nextTierLabel: null };
  }
  const span = Math.max(1, meta.nextThresholdPc - meta.floorPc);
  const gained = Math.max(0, lifetimeEarnedPc - meta.floorPc);
  const pct = Math.min(100, Math.round((gained / span) * 100));
  const remainingPc = Math.max(0, meta.nextThresholdPc - lifetimeEarnedPc);
  return { pct, remainingPc, nextTierLabel: meta.nextTierLabel };
}

export function formatPC(amount: number): string {
  return new Intl.NumberFormat('en-US').format(amount);
}

export function walletQueryKey(userId: string | null) {
  return ['wallet', userId] as const;
}

export function useWalletQuery(userId: string | null) {
  return useQuery<UserWallet | null>({
    queryKey: walletQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 30 * 1000,
    queryFn: async () => {
      if (!userId) return null;
      const supabase = createClient();
      const { data, error } = await supabase
        .from('user_wallets')
        .select(
          'user_id, member_code, balance_pc, lifetime_earned_pc, membership_tier, current_streak, best_streak, streak_started_date, last_streak_activity_date, last_workout_reward_date, last_nutrition_reward_date, last_discipline_bonus_date, last_weekly_objective_iso, last_monthly_body_ym, updated_at'
        )
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data as UserWallet | null;
    },
  });
}
