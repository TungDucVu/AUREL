'use server';

import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const onboardingInputSchema = z.object({
  memberName: z.string().trim().min(1, 'Name is required').max(80),
  timezone: z.string().trim().min(1).max(64),
  gender: z.enum(['Male', 'Female']),
  age: z.number().int().min(13).max(100),
  height_cm: z.number().min(100).max(250),
  weight_kg: z.number().min(30).max(300),
  primary_goal: z.enum(['bulk', 'cut', 'recomp', 'strength']),
  workout_days_per_week: z.number().int().min(2).max(6),
  calculatedBmr: z.number().int().positive(),
  calculatedTdee: z.number().int().positive(),
});

export type OnboardingActionInput = z.infer<typeof onboardingInputSchema>;

export interface OnboardingActionResult {
  ok: boolean;
  error?: string;
  planCreated?: boolean;
}

const STARTER_DAYS = [
  {
    day_number: 1,
    day_name: 'Session I',
    focus_muscle_group: 'Lower Body Strength & Stability',
    exercises: [
      { name: 'Barbell Back Squat', target_muscle: 'Quadriceps', sets: 4, rep_range: '6-8' },
      { name: 'Romanian Deadlift', target_muscle: 'Hamstrings', sets: 4, rep_range: '8-10' },
      { name: 'Walking Dumbbell Lunge', target_muscle: 'Glutes', sets: 3, rep_range: '10-12' },
    ],
  },
  {
    day_number: 2,
    day_name: 'Session II',
    focus_muscle_group: 'Upper Body Push & Pull',
    exercises: [
      { name: 'Incline Dumbbell Bench Press', target_muscle: 'Upper Pectorals', sets: 4, rep_range: '8-10' },
      { name: 'Wide-Grip Lat Pulldown', target_muscle: 'Latissimus Dorsi', sets: 4, rep_range: '10-12' },
      { name: 'Seated Overhead Dumbbell Press', target_muscle: 'Deltoids', sets: 4, rep_range: '8-10' },
      { name: 'Cable Rope Face Pull', target_muscle: 'Rear Deltoids', sets: 3, rep_range: '12-15' },
    ],
  },
  {
    day_number: 3,
    day_name: 'Session III',
    focus_muscle_group: 'Posterior Chain & Core',
    exercises: [
      { name: 'Trap Bar Deadlift', target_muscle: 'Posterior Chain', sets: 4, rep_range: '6-8' },
      { name: 'Seated Cable Row', target_muscle: 'Mid-Back', sets: 4, rep_range: '10-12' },
      { name: 'Hanging Leg Raise', target_muscle: 'Core', sets: 3, rep_range: '12-15' },
    ],
  },
  {
    day_number: 4,
    day_name: 'Session IV',
    focus_muscle_group: 'Conditioning & Mobility',
    exercises: [
      { name: 'Kettlebell Swing', target_muscle: 'Posterior Chain', sets: 4, rep_range: '15' },
      { name: 'Dumbbell Farmer Carry', target_muscle: 'Full Body', sets: 3, rep_range: '40m' },
      { name: 'Thoracic Rotation & Mobility Flow', target_muscle: 'Mobility', sets: 3, rep_range: '10/side' },
    ],
  },
];

export async function completeOnboardingAction(
  rawInput: OnboardingActionInput
): Promise<OnboardingActionResult> {
  const parsed = onboardingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid onboarding details.',
    };
  }

  const input = parsed.data;
  const supabase = createClient();

  // Derive member identity strictly from the authenticated Supabase session
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: 'Authentication required.' };
  }

  // Read current profile to avoid triggering the 7-day timezone cooldown if timezone is unchanged
  const { data: currentProfile } = await supabase
    .from('profiles')
    .select('timezone')
    .eq('id', user.id)
    .maybeSingle();

  const profileUpdate: Record<string, unknown> = {
    display_name: input.memberName,
    gender: input.gender === 'Male' ? 'male' : 'female',
    age: input.age,
    height_cm: input.height_cm,
    weight_kg: input.weight_kg,
    primary_goal: input.primary_goal,
    workout_days_per_week: input.workout_days_per_week,
    onboarding_completed: true,
    profile_completion_pct: 80,
  };

  if (!currentProfile || currentProfile.timezone !== input.timezone) {
    profileUpdate.timezone = input.timezone;
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update(profileUpdate)
    .eq('id', user.id);

  if (profileError) {
    if (profileError.message?.includes('timezone_change_cooldown_active')) {
      return {
        ok: false,
        error: 'Account timezone may only be updated once every 7 days.',
      };
    }
    if (profileError.message?.includes('invalid_timezone')) {
      return { ok: false, error: 'Please select a valid IANA timezone.' };
    }
    return { ok: false, error: 'Unable to save your dossier. Please retry.' };
  }

  // Idempotent starter workout plan creation (prevents duplicates on retries)
  let planCreated = false;
  const { data: existingPlan } = await supabase
    .from('workout_plans')
    .select('id')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (!existingPlan) {
    const { data: newPlan, error: planError } = await supabase
      .from('workout_plans')
      .insert({
        user_id: user.id,
        split_name: `AUREL Bespoke ${input.workout_days_per_week}-Day Regimen`,
        days_per_week: input.workout_days_per_week,
        is_active: true,
      })
      .select('id')
      .single();

    if (planError) {
      // Unique violation on idx_one_active_workout_plan means a concurrent retry already created it
      if (planError.code !== '23505') {
        return {
          ok: false,
          error: 'Profile saved, but starter regimen could not be initialized.',
        };
      }
    } else if (newPlan) {
      planCreated = true;
      const daysToCreate = STARTER_DAYS.slice(
        0,
        Math.min(input.workout_days_per_week, STARTER_DAYS.length)
      );

      for (let i = 0; i < daysToCreate.length; i++) {
        const template = daysToCreate[i];
        const { data: createdDay } = await supabase
          .from('workout_days')
          .insert({
            plan_id: newPlan.id,
            day_number: template.day_number,
            day_name: template.day_name,
            focus_muscle_group: template.focus_muscle_group,
            order_index: i + 1,
          })
          .select('id')
          .single();

        if (createdDay) {
          await supabase.from('workout_day_exercises').insert(
            template.exercises.map((ex, exIdx) => ({
              day_id: createdDay.id,
              order_index: exIdx + 1,
              exercise_name: ex.name,
              target_muscle: ex.target_muscle,
              sets: ex.sets,
              rep_range: ex.rep_range,
            }))
          );
        }
      }
    }
  }

  return { ok: true, planCreated };
}
