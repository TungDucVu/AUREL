'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { walletQueryKey } from '@/lib/queries/useWallet';
import { ledgerBaseQueryKey } from '@/lib/queries/useLedger';

export interface WorkoutDayExerciseRow {
  id: string;
  day_id: string;
  exercise_name: string;
  target_muscle: string | null;
  sets: number;
  rep_range: string | null;
  order_index: number;
}

export interface WorkoutDayRow {
  id: string;
  plan_id: string;
  day_number: number;
  day_name: string;
  focus_muscle_group: string | null;
  workout_day_exercises: WorkoutDayExerciseRow[];
}

export interface ActiveWorkoutPlan {
  id: string;
  user_id: string;
  split_name: string;
  days_per_week: number;
  is_active: boolean;
  created_at: string;
  workout_days: WorkoutDayRow[];
}

export type SessionVerificationStatus = 'self_reported' | 'verified_timer';

export interface WorkoutSessionRow {
  id: string;
  user_id: string;
  workout_plan_id: string | null;
  workout_day_id: string | null;
  plan_days_per_week_snapshot: number | null;
  session_date: string;
  session_label: string | null;
  completed_sets: number;
  total_sets: number;
  duration_minutes: number | null;
  is_timer_session: boolean;
  started_at: string;
  settled_at: string | null;
  verification_status: SessionVerificationStatus;
  reward_ledger_id: string | null;
  created_at: string;
}

export interface SettlementResult {
  session_id: string;
  verification_status: SessionVerificationStatus;
  duration_minutes: number;
  settled_at: string;
  credited_pc: number;
  ledger_id: string | null;
  already_settled?: boolean;
}

export const REGIMEN_MIN_MINUTES = 10;
export const REGIMEN_MAX_MINUTES = 240;
export const REGIMEN_SET_THRESHOLD = 0.75;

export function regimenPlanQueryKey(userId: string | null) {
  return ['regimen-plan', userId] as const;
}

export function regimenSessionsQueryKey(userId: string | null) {
  return ['regimen-sessions', userId] as const;
}

export function useActiveWorkoutPlanQuery(userId: string | null) {
  return useQuery<ActiveWorkoutPlan | null>({
    queryKey: regimenPlanQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 60 * 1000,
    queryFn: async () => {
      if (!userId) return null;
      const supabase = createClient();
      const { data, error } = await supabase
        .from('workout_plans')
        .select(
          `
          id,
          user_id,
          split_name,
          days_per_week,
          is_active,
          created_at,
          workout_days (
            id,
            plan_id,
            day_number,
            day_name,
            focus_muscle_group,
            workout_day_exercises (
              id,
              day_id,
              exercise_name,
              target_muscle,
              sets,
              rep_range,
              order_index
            )
          )
        `
        )
        .eq('user_id', userId)
        .eq('is_active', true)
        .maybeSingle();

      if (error) {
        throw error;
      }

      if (!data) return null;

      const plan = data as unknown as ActiveWorkoutPlan;
      plan.workout_days = (plan.workout_days ?? [])
        .map((day) => ({
          ...day,
          workout_day_exercises: [...(day.workout_day_exercises ?? [])].sort(
            (a, b) => a.order_index - b.order_index
          ),
        }))
        .sort((a, b) => a.day_number - b.day_number);

      return plan;
    },
  });
}

export function useWorkoutSessionsQuery(userId: string | null) {
  return useQuery<WorkoutSessionRow[]>({
    queryKey: regimenSessionsQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 15 * 1000,
    queryFn: async () => {
      if (!userId) return [];
      const supabase = createClient();
      const { data, error } = await supabase
        .from('workout_sessions')
        .select(
          'id, user_id, workout_plan_id, workout_day_id, plan_days_per_week_snapshot, session_date, session_label, completed_sets, total_sets, duration_minutes, is_timer_session, started_at, settled_at, verification_status, reward_ledger_id, created_at'
        )
        .eq('user_id', userId)
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(30);

      if (error) {
        throw error;
      }

      return (data ?? []) as WorkoutSessionRow[];
    },
  });
}

export function useStartWorkoutSessionMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<
    WorkoutSessionRow,
    Error,
    {
      workoutDayId: string | null;
      sessionLabel: string;
      totalSets?: number;
    }
  >({
    mutationFn: async ({ workoutDayId, sessionLabel, totalSets = 0 }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('rpc_start_workout_session', {
        p_workout_day_id: workoutDayId,
        p_session_label: sessionLabel,
        p_total_sets: totalSets,
      });

      if (error) {
        throw new Error(error.message || 'Unable to start timed session.');
      }

      return data as WorkoutSessionRow;
    },
    onSuccess: async () => {
      if (!userId) return;
      await queryClient.invalidateQueries({
        queryKey: regimenSessionsQueryKey(userId),
      });
    },
  });
}

export function useUpdateSessionProgressMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<
    WorkoutSessionRow,
    Error,
    {
      sessionId: string;
      completedSets: number;
    }
  >({
    mutationFn: async ({ sessionId, completedSets }) => {
      const supabase = createClient();
      // Pass p_total_sets: null so scheduled sessions never attempt to alter prescribed total_sets
      const { data, error } = await supabase.rpc(
        'rpc_update_workout_session_progress',
        {
          p_session_id: sessionId,
          p_completed_sets: Math.max(0, Math.floor(completedSets)),
          p_total_sets: null,
          p_session_label: null,
        }
      );

      if (error) {
        throw new Error(error.message || 'Unable to save set progress.');
      }

      return data as WorkoutSessionRow;
    },
    onSuccess: (updated) => {
      if (!userId) return;
      queryClient.setQueryData<WorkoutSessionRow[]>(
        regimenSessionsQueryKey(userId),
        (prev) =>
          prev
            ? prev.map((s) => (s.id === updated.id ? updated : s))
            : [updated]
      );
    },
  });
}

export function useSettleWorkoutSessionMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<SettlementResult, Error, { sessionId: string }>({
    mutationFn: async ({ sessionId }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc('rpc_settle_workout_session', {
        p_session_id: sessionId,
      });

      if (error) {
        // Idempotent handling: if a repeated/concurrent click hits already_settled, reconcile cleanly
        if (error.message?.includes('workout_session_already_settled')) {
          const { data: existing } = await supabase
            .from('workout_sessions')
            .select(
              'id, verification_status, duration_minutes, settled_at, reward_ledger_id'
            )
            .eq('id', sessionId)
            .maybeSingle();

          if (existing && existing.settled_at) {
            return {
              session_id: existing.id,
              verification_status:
                existing.verification_status as SessionVerificationStatus,
              duration_minutes: existing.duration_minutes ?? 0,
              settled_at: existing.settled_at,
              credited_pc: 0,
              ledger_id: existing.reward_ledger_id,
              already_settled: true,
            };
          }
        }
        throw new Error(error.message || 'Unable to settle workout session.');
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (!row) {
        throw new Error('Settlement returned no result.');
      }

      return row as SettlementResult;
    },
    onSuccess: async () => {
      if (!userId) return;
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: regimenSessionsQueryKey(userId),
        }),
        queryClient.invalidateQueries({ queryKey: walletQueryKey(userId) }),
        queryClient.invalidateQueries({ queryKey: ledgerBaseQueryKey(userId) }),
      ]);
    },
  });
}

export function useLogSelfReportedWorkoutMutation(userId: string | null) {
  const queryClient = useQueryClient();

  return useMutation<
    WorkoutSessionRow,
    Error,
    {
      workoutDayId: string | null;
      sessionLabel: string;
      completedSets: number;
      totalSets: number;
    }
  >({
    mutationFn: async ({
      workoutDayId,
      sessionLabel,
      completedSets,
      totalSets,
    }) => {
      const supabase = createClient();
      const { data, error } = await supabase.rpc(
        'rpc_log_self_reported_workout',
        {
          p_workout_day_id: workoutDayId,
          p_session_label: sessionLabel,
          p_completed_sets: Math.max(0, Math.floor(completedSets)),
          p_total_sets: Math.max(0, Math.floor(totalSets)),
        }
      );

      if (error) {
        throw new Error(error.message || 'Unable to record self-reported log.');
      }

      return data as WorkoutSessionRow;
    },
    onSuccess: async () => {
      if (!userId) return;
      await queryClient.invalidateQueries({
        queryKey: regimenSessionsQueryKey(userId),
      });
    },
  });
}
