'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { TodayProgressDashboard } from '@/components/TodayProgressDashboard';
import { useAurelStore } from '@/lib/store';
import { useAuth } from '@/components/QueryProvider';
import { useProfileQuery } from '@/lib/queries/useProfile';
import { useWalletQuery, walletQueryKey } from '@/lib/queries/useWallet';
import { ledgerBaseQueryKey } from '@/lib/queries/useLedger';
import {
  useActiveWorkoutPlanQuery,
  useWorkoutSessionsQuery,
  regimenSessionsQueryKey,
} from '@/lib/queries/useRegimen';
import {
  useDiningLedgerQuery,
  diningLedgerBaseKey,
} from '@/lib/queries/useDiningLedger';

export default function LoungePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, userId } = useAuth();
  const { data: profile } = useProfileQuery(userId);
  const {
    data: wallet,
    isLoading: walletLoading,
    isError: walletError,
    isFetching: walletFetching,
  } = useWalletQuery(userId);
  const { data: activePlan } = useActiveWorkoutPlanQuery(userId);
  const { data: sessions = [] } = useWorkoutSessionsQuery(userId);
  const { data: diningData } = useDiningLedgerQuery(
    userId,
    profile?.timezone ?? 'UTC'
  );
  const {
    member,
    openConciergeModal,
    setShowOnboardingModal,
  } = useAurelStore();

  const displayName =
    profile?.display_name ||
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    member.name;

  const handleRefreshWallet = () => {
    if (!userId) return;
    void queryClient.invalidateQueries({ queryKey: walletQueryKey(userId) });
    void queryClient.invalidateQueries({ queryKey: ledgerBaseQueryKey(userId) });
    void queryClient.invalidateQueries({ queryKey: regimenSessionsQueryKey(userId) });
    void queryClient.invalidateQueries({ queryKey: diningLedgerBaseKey(userId) });
  };

  // Derive live Regimen summary from active/latest server workout_sessions + active workout_plans
  const activeSession =
    sessions.find((s) => s.settled_at === null && s.is_timer_session) ?? null;
  const latestSettled =
    sessions.find((s) => s.settled_at !== null) ?? null;
  const firstPlanDay = activePlan?.workout_days?.[0] ?? null;
  const firstPlanTotalSets =
    firstPlanDay?.workout_day_exercises?.reduce((s, e) => s + e.sets, 0) ?? 0;

  const currentWorkout = activeSession
    ? {
        currentDay: 1,
        totalDays: activePlan?.days_per_week ?? 4,
        completedExercises: 0,
        totalExercises: firstPlanDay?.workout_day_exercises?.length ?? 0,
        completedSets: activeSession.completed_sets,
        totalSets: Math.max(1, activeSession.total_sets),
        dayName: activeSession.session_label || 'Active Timed Session',
      }
    : latestSettled &&
      wallet?.last_workout_reward_date &&
      latestSettled.session_date === wallet.last_workout_reward_date
    ? {
        currentDay: 1,
        totalDays: activePlan?.days_per_week ?? 4,
        completedExercises: firstPlanDay?.workout_day_exercises?.length ?? 0,
        totalExercises: firstPlanDay?.workout_day_exercises?.length ?? 0,
        completedSets: latestSettled.completed_sets,
        totalSets: Math.max(1, latestSettled.total_sets),
        dayName: latestSettled.session_label || 'Regimen Settled Today',
      }
    : {
        currentDay: 1,
        totalDays: activePlan?.days_per_week ?? 4,
        completedExercises: 0,
        totalExercises: firstPlanDay?.workout_day_exercises?.length ?? 0,
        completedSets: 0,
        totalSets: Math.max(1, firstPlanTotalSets),
        dayName:
          firstPlanDay?.focus_muscle_group ||
          activePlan?.split_name ||
          'Scheduled Regimen',
      };

  const liveMacro = {
    calories: {
      current: diningData?.dailyLog?.consumed_calories ?? 0,
      total: diningData?.dailyLog?.target_calories ?? 2200,
    },
    protein: {
      current: diningData?.dailyLog?.consumed_protein_g ?? 0,
      total: diningData?.dailyLog?.target_protein_g ?? 165,
    },
    carb: {
      current: diningData?.dailyLog?.consumed_carbs_g ?? 0,
      total: diningData?.dailyLog?.target_carbs_g ?? 220,
    },
    fat: {
      current: diningData?.dailyLog?.consumed_fat_g ?? 0,
      total: diningData?.dailyLog?.target_fat_g ?? 70,
    },
  };

  return (
    <TodayProgressDashboard
      userId={userId}
      memberName={displayName}
      timezone={profile?.timezone ?? 'UTC'}
      wallet={wallet}
      walletLoading={walletLoading}
      walletError={walletError}
      walletFetching={walletFetching}
      onRefreshWallet={handleRefreshWallet}
      workout={currentWorkout}
      macro={liveMacro}
      onGoToRegimen={() => router.push('/regimen')}
      onGoToDining={() => router.push('/dining')}
      onGoToGallery={() => router.push('/gallery')}
      onOpenDiningConcierge={() => openConciergeModal('meal')}
      onReopenOnboarding={() => setShowOnboardingModal(true)}
    />
  );
}
