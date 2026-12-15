'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { walletQueryKey } from '@/lib/queries/useWallet';
import { ledgerBaseQueryKey } from '@/lib/queries/useLedger';
import {
  recordBodyLedgerCheckinAction,
  type BodyCheckinActionResult,
} from '@/app/actions/bodyLedger';

export interface BodyCheckinRow {
  id: string;
  user_id: string;
  scale_weight_kg: number;
  photo_front_url: string | null;
  photo_side_url: string | null;
  estimated_bodyfat: number | null;
  ai_analysis: string | null;
  created_at: string;
}

export function bodyCheckinsQueryKey(userId: string | null) {
  return ['body_checkins', userId] as const;
}

export function useBodyCheckinsQuery(userId: string | null) {
  return useQuery<BodyCheckinRow[]>({
    queryKey: bodyCheckinsQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 30 * 1000,
    queryFn: async () => {
      if (!userId) return [];
      const supabase = createClient();
      const { data, error } = await supabase
        .from('body_checkins')
        .select(
          'id, user_id, scale_weight_kg, photo_front_url, photo_side_url, estimated_bodyfat, ai_analysis, created_at'
        )
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(24);

      if (error) {
        throw error;
      }

      return (data ?? []) as BodyCheckinRow[];
    },
  });
}

export function useRecordBodyCheckinMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<BodyCheckinActionResult, Error, FormData>({
    mutationFn: async (formData) => {
      const res = await recordBodyLedgerCheckinAction(formData);
      if (!res.ok) {
        throw new Error(res.error || 'Unable to record Body Ledger check-in.');
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bodyCheckinsQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: walletQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: ledgerBaseQueryKey(userId) }),
      ]);
    },
  });
}
