'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export type LedgerEntryType = 'earn' | 'spend';
export type LedgerFilter = 'all' | 'earn' | 'spend';

export type LedgerSourceType =
  | 'workout_settled'
  | 'nutrition_adherence'
  | 'daily_discipline'
  | 'streak_milestone'
  | 'weekly_objective'
  | 'body_ledger'
  | 'gallery_acquisition';

export interface CreditLedgerEntry {
  id: string;
  user_id: string;
  entry_type: LedgerEntryType;
  amount_pc: number;
  balance_after_pc: number;
  source_type: LedgerSourceType;
  reference_id: string | null;
  description: string;
  created_at: string;
}

export interface LedgerPageResult {
  entries: CreditLedgerEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export const LEDGER_SOURCE_LABELS: Record<LedgerSourceType, string> = {
  workout_settled: 'Regimen Settled',
  nutrition_adherence: 'Dining Ledger Adherence',
  daily_discipline: 'Daily Discipline Bonus',
  streak_milestone: '7-Day Discipline Streak',
  weekly_objective: 'Weekly Regimen Objective',
  body_ledger: 'The Body Ledger',
  gallery_acquisition: 'Gallery Acquisition',
};

export const LEDGER_DEFAULT_PAGE_SIZE = 10;

export function ledgerBaseQueryKey(userId: string | null) {
  return ['ledger', userId] as const;
}

export function ledgerQueryKey(
  userId: string | null,
  filter: LedgerFilter,
  page: number,
  pageSize: number = LEDGER_DEFAULT_PAGE_SIZE
) {
  return ['ledger', userId, filter, page, pageSize] as const;
}

export function useLedgerQuery(
  userId: string | null,
  filter: LedgerFilter = 'all',
  page: number = 0,
  pageSize: number = LEDGER_DEFAULT_PAGE_SIZE,
  enabled: boolean = true
) {
  return useQuery<LedgerPageResult>({
    queryKey: ledgerQueryKey(userId, filter, page, pageSize),
    enabled: Boolean(userId) && enabled,
    staleTime: 30 * 1000,
    queryFn: async () => {
      if (!userId) {
        return {
          entries: [],
          totalCount: 0,
          page,
          pageSize,
          hasNextPage: false,
          hasPrevPage: false,
        };
      }

      const supabase = createClient();
      const from = page * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('credit_ledger')
        .select(
          'id, user_id, entry_type, amount_pc, balance_after_pc, source_type, reference_id, description, created_at',
          { count: 'exact' }
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to);

      if (filter !== 'all') {
        query = query.eq('entry_type', filter);
      }

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      const totalCount = count ?? 0;
      const entries = (data ?? []) as CreditLedgerEntry[];

      return {
        entries,
        totalCount,
        page,
        pageSize,
        hasNextPage: from + entries.length < totalCount,
        hasPrevPage: page > 0,
      };
    },
  });
}
