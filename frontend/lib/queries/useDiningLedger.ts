'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { walletQueryKey } from '@/lib/queries/useWallet';
import { ledgerBaseQueryKey } from '@/lib/queries/useLedger';
import {
  addMealItemAction,
  updateMealItemAction,
  deleteMealItemAction,
  confirmDailyDiningLedgerAction,
  type AddMealInput,
  type UpdateMealInput,
  type MealActionResult,
  type ConfirmDiningLedgerResult,
} from '@/app/actions/dining';

export interface DailyNutritionLogRow {
  id: string;
  user_id: string;
  log_date: string;
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
  consumed_calories: number;
  consumed_protein_g: number;
  consumed_carbs_g: number;
  consumed_fat_g: number;
  checked_in_at: string | null;
  created_at: string;
}

export interface MealItemRow {
  id: string;
  daily_log_id: string;
  user_id: string;
  dish_name: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack' | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  image_url: string | null;
  created_at: string;
}

export interface DiningLedgerData {
  localDate: string;
  dailyLog: DailyNutritionLogRow | null;
  meals: MealItemRow[];
}

export function getClientLocalDate(timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
}

export function diningLedgerBaseKey(userId: string | null) {
  return ['dining_ledger', userId] as const;
}

export function diningLedgerQueryKey(userId: string | null, localDate: string) {
  return ['dining_ledger', userId, localDate] as const;
}

export function useDiningLedgerQuery(
  userId: string | null,
  timezone: string = 'UTC'
) {
  const localDate = getClientLocalDate(timezone);

  return useQuery<DiningLedgerData>({
    queryKey: diningLedgerQueryKey(userId, localDate),
    enabled: Boolean(userId),
    staleTime: 15 * 1000,
    queryFn: async () => {
      if (!userId) {
        return { localDate, dailyLog: null, meals: [] };
      }

      const supabase = createClient();
      const { data: logRow, error: logError } = await supabase
        .from('daily_nutrition_logs')
        .select(
          'id, user_id, log_date, target_calories, target_protein_g, target_carbs_g, target_fat_g, consumed_calories, consumed_protein_g, consumed_carbs_g, consumed_fat_g, checked_in_at, created_at'
        )
        .eq('user_id', userId)
        .eq('log_date', localDate)
        .maybeSingle();

      if (logError) {
        throw logError;
      }

      if (!logRow) {
        return { localDate, dailyLog: null, meals: [] };
      }

      const { data: meals, error: mealsError } = await supabase
        .from('meal_items')
        .select(
          'id, daily_log_id, user_id, dish_name, meal_type, calories, protein_g, carbs_g, fat_g, image_url, created_at'
        )
        .eq('daily_log_id', logRow.id)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false });

      if (mealsError) {
        throw mealsError;
      }

      return {
        localDate,
        dailyLog: logRow as DailyNutritionLogRow,
        meals: (meals ?? []) as MealItemRow[],
      };
    },
  });
}

export function useAddMealMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<MealActionResult, Error, AddMealInput>({
    mutationFn: async (input) => {
      const res = await addMealItemAction(input);
      if (!res.ok) {
        throw new Error(res.error || 'Unable to log meal.');
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await queryClient.invalidateQueries({
        queryKey: diningLedgerBaseKey(userId),
      });
    },
  });
}

export function useUpdateMealMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<MealActionResult, Error, UpdateMealInput>({
    mutationFn: async (input) => {
      const res = await updateMealItemAction(input);
      if (!res.ok) {
        throw new Error(res.error || 'Unable to update meal.');
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await queryClient.invalidateQueries({
        queryKey: diningLedgerBaseKey(userId),
      });
    },
  });
}

export function useDeleteMealMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<MealActionResult, Error, string>({
    mutationFn: async (mealId) => {
      const res = await deleteMealItemAction(mealId);
      if (!res.ok) {
        throw new Error(res.error || 'Unable to remove meal.');
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await queryClient.invalidateQueries({
        queryKey: diningLedgerBaseKey(userId),
      });
    },
  });
}

export function useConfirmDiningLedgerMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<ConfirmDiningLedgerResult, Error, void>({
    mutationFn: async () => {
      const res = await confirmDailyDiningLedgerAction();
      if (!res.ok) {
        throw new Error(res.error || 'Unable to confirm Dining Ledger.');
      }
      return res;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: diningLedgerBaseKey(userId) }),
        queryClient.invalidateQueries({ queryKey: walletQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: ledgerBaseQueryKey(userId) }),
      ]);
    },
  });
}
