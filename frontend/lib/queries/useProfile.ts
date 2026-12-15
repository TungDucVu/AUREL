'use client';

import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';

export interface MemberProfileRow {
  id: string;
  email: string | null;
  display_name: string | null;
  gender: 'male' | 'female' | 'other' | null;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  target_weight_kg: number | null;
  bodyfat_est: number | null;
  activity_level: string | null;
  primary_goal: 'cut' | 'bulk' | 'recomp' | 'strength' | 'endurance' | null;
  workout_days_per_week: number | null;
  injuries: string[] | null;
  dietary_preferences: Record<string, unknown> | null;
  timezone: string;
  timezone_updated_at: string | null;
  onboarding_completed: boolean;
  created_at: string;
}

export function profileQueryKey(userId: string | null) {
  return ['profile', userId] as const;
}

export function useProfileQuery(userId: string | null) {
  return useQuery<MemberProfileRow | null>({
    queryKey: profileQueryKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return null;
      const supabase = createClient();
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, email, display_name, gender, age, height_cm, weight_kg, target_weight_kg, bodyfat_est, activity_level, primary_goal, workout_days_per_week, injuries, dietary_preferences, timezone, timezone_updated_at, onboarding_completed, created_at'
        )
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      return data as MemberProfileRow | null;
    },
  });
}
