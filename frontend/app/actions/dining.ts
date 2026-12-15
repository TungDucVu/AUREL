'use server';

import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const mealInputSchema = z.object({
  dish_name: z.string().trim().min(1, 'Dish name is required').max(120),
  meal_type: z.enum(['breakfast', 'lunch', 'dinner', 'snack']).default('lunch'),
  calories: z.number().int().min(0).max(5000),
  protein_g: z.number().int().min(0).max(500),
  carbs_g: z.number().int().min(0).max(1000),
  fat_g: z.number().int().min(0).max(500),
});

const mealUpdateSchema = mealInputSchema.partial().extend({
  id: z.string().uuid('Invalid meal ID'),
});

export type AddMealInput = z.infer<typeof mealInputSchema>;
export type UpdateMealInput = z.infer<typeof mealUpdateSchema>;

export interface MealActionResult {
  ok: boolean;
  error?: string;
  mealId?: string;
  dailyLogId?: string;
  localDate?: string;
}

export interface ConfirmDiningLedgerResult {
  ok: boolean;
  error?: string;
  localDate?: string;
  nutritionAwardedPc: number;
  nutritionWasDuplicate: boolean;
  disciplineAwardedPc: number;
  disciplineEligibleType?: 'training_day' | 'rest_day' | 'none' | 'already_awarded';
  totalAwardedPc: number;
}

function getLocalDateForTimezone(timeZone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }
}

/**
 * Computes ISO week string (YYYY-"W"WW) from a YYYY-MM-DD calendar date.
 */
function getIsoWeekFromDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function getOrCreateTodayLog(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  localDate: string
): Promise<{ id: string; checked_in_at: string | null } | null> {
  const { data: existing } = await supabase
    .from('daily_nutrition_logs')
    .select('id, checked_in_at')
    .eq('user_id', userId)
    .eq('log_date', localDate)
    .maybeSingle();

  if (existing) {
    return existing;
  }

  const { data: inserted, error: insertErr } = await supabase
    .from('daily_nutrition_logs')
    .insert({
      user_id: userId,
      log_date: localDate,
      target_calories: 2200,
      target_protein_g: 165,
      target_carbs_g: 220,
      target_fat_g: 70,
    })
    .select('id, checked_in_at')
    .single();

  if (insertErr) {
    // Handle concurrent creation race cleanly
    if (insertErr.code === '23505') {
      const { data: retryRow } = await supabase
        .from('daily_nutrition_logs')
        .select('id, checked_in_at')
        .eq('user_id', userId)
        .eq('log_date', localDate)
        .maybeSingle();
      return retryRow ?? null;
    }
    throw insertErr;
  }

  return inserted;
}

export async function addMealItemAction(
  rawInput: AddMealInput
): Promise<MealActionResult> {
  const parsed = mealInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid meal details.',
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: 'Authentication required.' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('timezone')
    .eq('id', user.id)
    .maybeSingle();

  const localDate = getLocalDateForTimezone(profile?.timezone || 'UTC');

  try {
    const dailyLog = await getOrCreateTodayLog(supabase, user.id, localDate);
    if (!dailyLog) {
      return { ok: false, error: 'Unable to initialize today’s Dining Ledger.' };
    }

    const { data: insertedMeal, error: mealError } = await supabase
      .from('meal_items')
      .insert({
        daily_log_id: dailyLog.id,
        user_id: user.id,
        dish_name: parsed.data.dish_name,
        meal_type: parsed.data.meal_type,
        calories: parsed.data.calories,
        protein_g: parsed.data.protein_g,
        carbs_g: parsed.data.carbs_g,
        fat_g: parsed.data.fat_g,
      })
      .select('id')
      .single();

    if (mealError || !insertedMeal) {
      return { ok: false, error: mealError?.message || 'Unable to log meal.' };
    }

    return {
      ok: true,
      mealId: insertedMeal.id,
      dailyLogId: dailyLog.id,
      localDate,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to log meal.',
    };
  }
}

export async function updateMealItemAction(
  rawInput: UpdateMealInput
): Promise<MealActionResult> {
  const parsed = mealUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid meal update.',
    };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: 'Authentication required.' };
  }

  const { id, ...fields } = parsed.data;
  const { data: updated, error: updateError } = await supabase
    .from('meal_items')
    .update(fields)
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id, daily_log_id')
    .maybeSingle();

  if (updateError) {
    return { ok: false, error: updateError.message || 'Unable to update meal.' };
  }
  if (!updated) {
    return { ok: false, error: 'Meal entry not found.' };
  }

  return { ok: true, mealId: updated.id, dailyLogId: updated.daily_log_id };
}

export async function deleteMealItemAction(
  mealId: string
): Promise<MealActionResult> {
  const idParsed = z.string().uuid().safeParse(mealId);
  if (!idParsed.success) {
    return { ok: false, error: 'Invalid meal ID.' };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, error: 'Authentication required.' };
  }

  const { error: deleteError } = await supabase
    .from('meal_items')
    .delete()
    .eq('id', idParsed.data)
    .eq('user_id', user.id);

  if (deleteError) {
    return { ok: false, error: deleteError.message || 'Unable to remove meal.' };
  }

  return { ok: true, mealId: idParsed.data };
}

/**
 * Explicit "Confirm Daily Ledger" Server Action:
 * - Never trusts client-supplied user_id or dates.
 * - Requires >= 2 substantive meal entries (calories > 0) for the member's local date.
 * - Never short-circuits on checked_in_at IS NOT NULL so retries recover seamlessly.
 * - Issues +80 PC (nutrition_adherence) via service_role rpc_issue_prestige_credits.
 * - Evaluates +40 PC (daily_discipline) for training days OR eligible scheduled rest days.
 * - Filters ONLY exact expected P0001 / 23505 idempotency/period errors on daily_discipline.
 */
export async function confirmDailyDiningLedgerAction(): Promise<ConfirmDiningLedgerResult> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: 'Authentication required.',
      nutritionAwardedPc: 0,
      nutritionWasDuplicate: false,
      disciplineAwardedPc: 0,
      totalAwardedPc: 0,
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('timezone')
    .eq('id', user.id)
    .maybeSingle();

  const tz = profile?.timezone || 'UTC';
  const localDate = getLocalDateForTimezone(tz);
  const currentIsoWeek = getIsoWeekFromDateString(localDate);

  const { data: dailyLog, error: logError } = await supabase
    .from('daily_nutrition_logs')
    .select('id, checked_in_at')
    .eq('user_id', user.id)
    .eq('log_date', localDate)
    .maybeSingle();

  if (logError || !dailyLog) {
    return {
      ok: false,
      error: 'Log at least 2 substantive meals today before confirming your Dining Ledger.',
      localDate,
      nutritionAwardedPc: 0,
      nutritionWasDuplicate: false,
      disciplineAwardedPc: 0,
      totalAwardedPc: 0,
    };
  }

  // Verify >= 2 substantive meal entries (calories > 0)
  const { data: meals, error: mealsError } = await supabase
    .from('meal_items')
    .select('id, calories')
    .eq('daily_log_id', dailyLog.id)
    .eq('user_id', user.id);

  if (mealsError) {
    return {
      ok: false,
      error: 'Unable to verify today’s meal entries. Please retry.',
      localDate,
      nutritionAwardedPc: 0,
      nutritionWasDuplicate: false,
      disciplineAwardedPc: 0,
      totalAwardedPc: 0,
    };
  }

  const substantiveCount = (meals ?? []).filter((m) => (m.calories ?? 0) > 0).length;
  if (substantiveCount < 2) {
    return {
      ok: false,
      error: `Log at least 2 substantive meals before confirming (${substantiveCount}/2 logged).`,
      localDate,
      nutritionAwardedPc: 0,
      nutritionWasDuplicate: false,
      disciplineAwardedPc: 0,
      totalAwardedPc: 0,
    };
  }

  // Stamp checked_in_at if NULL (never short-circuit if already non-null so retries recover rewards)
  if (!dailyLog.checked_in_at) {
    const { error: stampError } = await supabase
      .from('daily_nutrition_logs')
      .update({ checked_in_at: new Date().toISOString() })
      .eq('id', dailyLog.id)
      .eq('user_id', user.id);

    if (stampError) {
      return {
        ok: false,
        error: 'Unable to confirm Dining Ledger. Please retry.',
        localDate,
        nutritionAwardedPc: 0,
        nutritionWasDuplicate: false,
        disciplineAwardedPc: 0,
        totalAwardedPc: 0,
      };
    }
  }

  // Issue +80 PC nutrition_adherence via service_role RPC
  const admin = createAdminClient();
  const { data: nutData, error: nutError } = await admin.rpc(
    'rpc_issue_prestige_credits',
    {
      p_user_id: user.id,
      p_amount: 80,
      p_source_type: 'nutrition_adherence',
      p_reference_id: dailyLog.id,
      p_description: `Dining Ledger Confirmed (${localDate})`,
    }
  );

  if (nutError) {
    // Handle backward timezone shift cleanly if already settled
    if (
      nutError.code === 'P0001' &&
      nutError.message?.includes('reward_period_already_settled')
    ) {
      return {
        ok: true,
        localDate,
        nutritionAwardedPc: 0,
        nutritionWasDuplicate: true,
        disciplineAwardedPc: 0,
        disciplineEligibleType: 'already_awarded',
        totalAwardedPc: 0,
      };
    }
    return {
      ok: false,
      error: nutError.message || 'Unable to settle Dining Ledger credits.',
      localDate,
      nutritionAwardedPc: 0,
      nutritionWasDuplicate: false,
      disciplineAwardedPc: 0,
      totalAwardedPc: 0,
    };
  }

  const nutRow = Array.isArray(nutData) ? nutData[0] : nutData;
  const nutritionWasDuplicate = Boolean(nutRow?.was_duplicate);
  const nutritionAwardedPc = nutritionWasDuplicate ? 0 : Number(nutRow?.amount_pc ?? 80);

  // Evaluate Daily Discipline Bonus (+40 PC) using approved Section 4 snapshot rules
  const { data: verifiedSessions } = await supabase
    .from('workout_sessions')
    .select('id, session_date, workout_day_id, workout_plan_id, settled_at')
    .eq('user_id', user.id)
    .eq('verification_status', 'verified_timer')
    .not('settled_at', 'is', null);

  const settledToday = (verifiedSessions ?? []).some((s) => {
    if (s.session_date === localDate) return true;
    if (s.settled_at) {
      return getLocalDateForTimezone(tz, new Date(s.settled_at)) === localDate;
    }
    return false;
  });

  let disciplineEligibleType: 'training_day' | 'rest_day' | 'none' | 'already_awarded' = 'none';

  if (settledToday) {
    disciplineEligibleType = 'training_day';
  } else {
    // Scheduled rest-day check: active plan (days_per_week < 7) AND distinct scheduled verified days in ISO week >= days_per_week
    const { data: activePlan } = await supabase
      .from('workout_plans')
      .select('id, days_per_week')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (activePlan && activePlan.days_per_week < 7) {
      const distinctScheduledDates = new Set(
        (verifiedSessions ?? [])
          .filter(
            (s) =>
              s.workout_day_id !== null &&
              s.workout_plan_id !== null &&
              getIsoWeekFromDateString(s.session_date) === currentIsoWeek
          )
          .map((s) => s.session_date)
      );

      if (distinctScheduledDates.size >= activePlan.days_per_week) {
        disciplineEligibleType = 'rest_day';
      }
    }
  }

  let disciplineAwardedPc = 0;

  if (disciplineEligibleType === 'training_day' || disciplineEligibleType === 'rest_day') {
    const { data: ddData, error: ddError } = await admin.rpc(
      'rpc_issue_prestige_credits',
      {
        p_user_id: user.id,
        p_amount: 40,
        p_source_type: 'daily_discipline',
        p_reference_id: dailyLog.id,
        p_description:
          disciplineEligibleType === 'rest_day'
            ? `Daily Discipline Bonus — Scheduled Rest Day (${localDate})`
            : `Daily Discipline Bonus (${localDate})`,
      }
    );

    if (ddError) {
      // Treat ONLY exact expected period/idempotency errors as safe no-op; never swallow unrelated errors
      const isExpectedPeriodSettled =
        ddError.code === 'P0001' &&
        Boolean(ddError.message?.includes('reward_period_already_settled'));
      const isExpectedIdempotencyConflict =
        ddError.code === '23505' &&
        Boolean(
          ddError.message?.includes('idempotency_key_conflict') ||
            ddError.details?.includes('unique_user_idempotency')
        );

      if (isExpectedPeriodSettled || isExpectedIdempotencyConflict) {
        disciplineEligibleType = 'already_awarded';
      } else {
        console.error('[confirmDailyDiningLedgerAction] Unexpected daily_discipline error:', ddError);
        return {
          ok: false,
          error: 'Dining adherence settled, but Daily Discipline Bonus failed. Please retry Confirm Daily Ledger.',
          localDate,
          nutritionAwardedPc,
          nutritionWasDuplicate,
          disciplineAwardedPc: 0,
          totalAwardedPc: nutritionAwardedPc,
        };
      }
    } else {
      const ddRow = Array.isArray(ddData) ? ddData[0] : ddData;
      if (ddRow?.was_duplicate) {
        disciplineEligibleType = 'already_awarded';
      } else {
        disciplineAwardedPc = Number(ddRow?.amount_pc ?? 40);
      }
    }
  }

  return {
    ok: true,
    localDate,
    nutritionAwardedPc,
    nutritionWasDuplicate,
    disciplineAwardedPc,
    disciplineEligibleType,
    totalAwardedPc: nutritionAwardedPc + disciplineAwardedPc,
  };
}
