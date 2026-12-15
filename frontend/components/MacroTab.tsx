'use client';

import React, { useState } from 'react';
import {
  UtensilsCrossed,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  ChefHat,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/QueryProvider';
import { useProfileQuery } from '@/lib/queries/useProfile';
import {
  useDiningLedgerQuery,
  useAddMealMutation,
  useUpdateMealMutation,
  useDeleteMealMutation,
  useConfirmDiningLedgerMutation,
  type MealItemRow,
} from '@/lib/queries/useDiningLedger';
import { type ConfirmDiningLedgerResult } from '@/app/actions/dining';
import { formatPC } from '@/lib/queries/useWallet';
import { cn } from '@/lib/utils';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

const CURATED_SUGGESTIONS: {
  id: string;
  meal_type: MealType;
  dish_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  note: string;
}[] = [
  {
    id: 'sug-1',
    meal_type: 'breakfast',
    dish_name: 'Poached Eggs, Sourdough & Avocado',
    calories: 480,
    protein_g: 26,
    carbs_g: 42,
    fat_g: 22,
    note: 'Balanced morning protein and slow-release carbohydrates.',
  },
  {
    id: 'sug-2',
    meal_type: 'lunch',
    dish_name: 'Pan-Seared Salmon, Quinoa & Asparagus',
    calories: 590,
    protein_g: 44,
    carbs_g: 46,
    fat_g: 24,
    note: 'Omega-3 fatty acids and complete protein for midday recovery.',
  },
  {
    id: 'sug-3',
    meal_type: 'dinner',
    dish_name: 'Grilled Tenderloin & Roasted Sweet Potato',
    calories: 620,
    protein_g: 50,
    carbs_g: 54,
    fat_g: 20,
    note: 'Iron-rich lean protein paired with complex carbohydrates.',
  },
];

export const MacroTab: React.FC = () => {
  const { userId } = useAuth();
  const { data: profile } = useProfileQuery(userId);
  const timezone = profile?.timezone || 'UTC';

  const {
    data: diningData,
    isLoading,
    isError,
    refetch,
  } = useDiningLedgerQuery(userId, timezone);

  const addMutation = useAddMealMutation(userId);
  const updateMutation = useUpdateMealMutation(userId);
  const deleteMutation = useDeleteMealMutation(userId);
  const confirmMutation = useConfirmDiningLedgerMutation(userId);

  // Add meal form state
  const [dishName, setDishName] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [calories, setCalories] = useState('');
  const [proteinG, setProteinG] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDish, setEditDish] = useState('');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');

  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmReceipt, setConfirmReceipt] =
    useState<ConfirmDiningLedgerResult | null>(null);

  const dailyLog = diningData?.dailyLog ?? null;
  const meals = diningData?.meals ?? [];
  const localDate = diningData?.localDate ?? '';

  const consumedCalories = dailyLog?.consumed_calories ?? 0;
  const targetCalories = dailyLog?.target_calories ?? 2200;
  const consumedProtein = dailyLog?.consumed_protein_g ?? 0;
  const targetProtein = dailyLog?.target_protein_g ?? 165;
  const consumedCarbs = dailyLog?.consumed_carbs_g ?? 0;
  const targetCarbs = dailyLog?.target_carbs_g ?? 220;
  const consumedFat = dailyLog?.consumed_fat_g ?? 0;
  const targetFat = dailyLog?.target_fat_g ?? 70;

  const substantiveMealsCount = meals.filter((m) => m.calories > 0).length;
  const isConfirmedToday = Boolean(dailyLog?.checked_in_at);

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      await addMutation.mutateAsync({
        dish_name: dishName,
        meal_type: mealType,
        calories: Math.max(0, parseInt(calories || '0', 10) || 0),
        protein_g: Math.max(0, parseInt(proteinG || '0', 10) || 0),
        carbs_g: Math.max(0, parseInt(carbsG || '0', 10) || 0),
        fat_g: Math.max(0, parseInt(fatG || '0', 10) || 0),
      });
      setDishName('');
      setCalories('');
      setProteinG('');
      setCarbsG('');
      setFatG('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to log meal.');
    }
  };

  const handleQuickAdd = async (sug: (typeof CURATED_SUGGESTIONS)[number]) => {
    setActionError(null);
    try {
      await addMutation.mutateAsync({
        dish_name: sug.dish_name,
        meal_type: sug.meal_type,
        calories: sug.calories,
        protein_g: sug.protein_g,
        carbs_g: sug.carbs_g,
        fat_g: sug.fat_g,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to log meal.');
    }
  };

  const startEdit = (meal: MealItemRow) => {
    setEditingId(meal.id);
    setEditDish(meal.dish_name);
    setEditCalories(String(meal.calories));
    setEditProtein(String(meal.protein_g));
    setEditCarbs(String(meal.carbs_g));
    setEditFat(String(meal.fat_g));
    setActionError(null);
  };

  const handleSaveEdit = async (mealId: string) => {
    setActionError(null);
    try {
      await updateMutation.mutateAsync({
        id: mealId,
        dish_name: editDish,
        calories: Math.max(0, parseInt(editCalories || '0', 10) || 0),
        protein_g: Math.max(0, parseInt(editProtein || '0', 10) || 0),
        carbs_g: Math.max(0, parseInt(editCarbs || '0', 10) || 0),
        fat_g: Math.max(0, parseInt(editFat || '0', 10) || 0),
      });
      setEditingId(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update meal.');
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(mealId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove meal.');
    }
  };

  const handleConfirmDailyLedger = async () => {
    setActionError(null);
    try {
      const res = await confirmMutation.mutateAsync();
      setConfirmReceipt(res);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to confirm Dining Ledger.'
      );
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-20 rounded-editorial bg-aurel-surface border border-aurel-border animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-80 rounded-editorial bg-aurel-surface border border-aurel-border animate-pulse" />
          <div className="lg:col-span-7 h-80 rounded-editorial bg-aurel-surface border border-aurel-border animate-pulse" />
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-editorial border border-aurel-border bg-aurel-surface p-8 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-aurel-gold mx-auto" />
        <h2 className="font-serif text-xl text-aurel-ink">
          Unable to load The Dining Ledger
        </h2>
        <p className="text-sm text-aurel-muted">
          Please check your connection and retry.
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const macroBars = [
    { label: 'Calories', cur: consumedCalories, tot: targetCalories, unit: 'kcal' },
    { label: 'Protein', cur: consumedProtein, tot: targetProtein, unit: 'g' },
    { label: 'Carbs', cur: consumedCarbs, tot: targetCarbs, unit: 'g' },
    { label: 'Fat', cur: consumedFat, tot: targetFat, unit: 'g' },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-aurel-border pb-5">
        <div>
          <p className="text-[11px] uppercase tracking-luxury text-aurel-gold">
            Daily Nutrition Archive · {localDate}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-aurel-ink mt-1">
            The Dining Ledger
          </h1>
          <p className="text-sm text-aurel-muted mt-1">
            Consistent, mindful nourishment — rewarded for adherence, never restriction.
          </p>
        </div>

        <div className="aurel-card rounded-xl px-4 py-2.5 inline-flex items-center gap-4 self-start sm:self-auto">
          <div>
            <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
              Logged Today
            </p>
            <p
              data-testid="dining-consumed-calories"
              className="font-serif text-lg text-aurel-gold tabular-figures leading-tight"
            >
              {consumedCalories} / {targetCalories} kcal
            </p>
          </div>
          <div className="w-px h-7 bg-aurel-border" />
          <span
            data-testid="dining-substantive-count"
            className="text-xs text-aurel-ink tabular-figures"
          >
            {substantiveMealsCount} {substantiveMealsCount === 1 ? 'meal' : 'meals'}
          </span>
        </div>
      </div>

      {/* Inline Action Error */}
      {actionError && (
        <div
          role="alert"
          data-testid="dining-error-banner"
          className="rounded-xl border border-red-500/35 bg-red-950/30 px-4 py-3 flex items-center justify-between gap-3 text-xs text-red-200"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{actionError}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-300 hover:text-white uppercase tracking-editorial text-[10px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Confirmation Receipt Banner */}
      {confirmReceipt && (
        <div
          data-testid="dining-confirm-receipt"
          className="rounded-editorial border border-aurel-gold/50 bg-gradient-to-r from-[#231A14] to-[#17110D] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-aurel-gold"
        >
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full border border-aurel-gold/50 bg-aurel-gold/15 text-aurel-gold flex items-center justify-center shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
                Dining Ledger Confirmed
              </p>
              <h2 className="font-serif text-xl text-aurel-ink mt-0.5">
                {confirmReceipt.totalAwardedPc > 0
                  ? `+${formatPC(confirmReceipt.totalAwardedPc)} PC Credited to The Black Card`
                  : 'Daily Dining Ledger Already Settled'}
              </h2>
              <p className="text-xs text-aurel-muted mt-1">
                {confirmReceipt.nutritionAwardedPc > 0
                  ? `Nutrition Adherence: +${confirmReceipt.nutritionAwardedPc} PC`
                  : 'Nutrition Adherence privilege already claimed today'}
                {confirmReceipt.disciplineAwardedPc > 0
                  ? ` · Daily Discipline Bonus: +${confirmReceipt.disciplineAwardedPc} PC`
                  : ''}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmReceipt(null)}
            className="self-end sm:self-center text-aurel-muted hover:text-aurel-ink"
          >
            Dismiss
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 cols): MACRO SUMMARY + CONFIRM DAILY LEDGER + RECORD MEAL */}
        <div className="lg:col-span-5 space-y-5">
          {/* EXPLICIT CONFIRM DAILY LEDGER CARD */}
          <section
            data-testid="confirm-daily-ledger-card"
            className="rounded-editorial border border-aurel-gold/35 bg-aurel-surface p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
                  Daily Obligation · +80 PC
                </p>
                <h2 className="font-serif text-xl text-aurel-ink mt-0.5">
                  Confirm Daily Ledger
                </h2>
              </div>
              {isConfirmedToday && (
                <span
                  data-testid="dining-settled-badge"
                  className="px-2.5 py-1 rounded-full border border-aurel-gold/45 bg-aurel-gold/10 text-[9px] uppercase tracking-editorial text-aurel-goldHighlight shrink-0"
                >
                  Settled
                </span>
              )}
            </div>

            <p className="text-xs text-aurel-muted leading-relaxed">
              Record at least <strong className="text-aurel-ink">2 substantive meals</strong> today and confirm your Dining Ledger to earn <strong className="text-aurel-gold">+80 PC</strong> (plus <strong className="text-aurel-gold">+40 PC</strong> Daily Discipline Bonus when paired with a verified Regimen session or eligible rest day).
            </p>

            <div className="flex items-center justify-between text-xs text-aurel-muted pt-1">
              <span>Substantive Meals Logged</span>
              <span className="text-aurel-gold font-medium tabular-figures">
                {Math.min(substantiveMealsCount, 2)} / 2
              </span>
            </div>

            <Button
              variant="default"
              onClick={handleConfirmDailyLedger}
              disabled={confirmMutation.isPending || substantiveMealsCount < 2}
              data-testid="confirm-daily-ledger-btn"
              className="w-full gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {confirmMutation.isPending
                  ? 'Confirming Ledger...'
                  : isConfirmedToday
                  ? 'Re-Verify Daily Ledger'
                  : 'Confirm Daily Ledger (+80 PC)'}
              </span>
            </Button>
          </section>

          {/* LIVE MACRO PROGRESS BARS */}
          <section className="aurel-card rounded-editorial p-5 space-y-3.5">
            <p className="text-[11px] uppercase tracking-editorial text-aurel-muted">
              Macro Balance
            </p>
            {macroBars.map((m) => {
              const pct = Math.min(100, Math.round((m.cur / Math.max(1, m.tot)) * 100));
              return (
                <div key={m.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-aurel-ink">{m.label}</span>
                    <span className="text-aurel-muted tabular-figures">
                      {m.cur} / {m.tot} {m.unit}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-aurel-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-aurel-gold to-aurel-goldHighlight transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </section>

          {/* RECORD NEW MEAL FORM */}
          <form
            onSubmit={handleAddMeal}
            data-testid="add-meal-form"
            className="aurel-card rounded-editorial p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-aurel-gold" />
              <h2 className="font-serif text-lg text-aurel-ink">Record Meal</h2>
            </div>

            <div className="space-y-3">
              <div>
                <label htmlFor="meal-dish" className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1">
                  Dish Name
                </label>
                <input
                  id="meal-dish"
                  type="text"
                  required
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  placeholder="e.g. Grilled Sea Bass & Greens"
                  className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-sm text-aurel-ink focus:outline-none focus:border-aurel-gold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="meal-type" className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1">
                    Course
                  </label>
                  <select
                    id="meal-type"
                    value={mealType}
                    onChange={(e) => setMealType(e.target.value as MealType)}
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-sm text-aurel-ink focus:outline-none focus:border-aurel-gold"
                  >
                    <option value="breakfast">Breakfast</option>
                    <option value="lunch">Lunch</option>
                    <option value="dinner">Dinner</option>
                    <option value="snack">Refreshment</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="meal-calories" className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1">
                    Calories (kcal)
                  </label>
                  <input
                    id="meal-calories"
                    type="number"
                    min={0}
                    max={5000}
                    required
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="520"
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-sm text-aurel-ink tabular-figures focus:outline-none focus:border-aurel-gold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="meal-protein" className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1">
                    Protein (g)
                  </label>
                  <input
                    id="meal-protein"
                    type="number"
                    min={0}
                    max={500}
                    value={proteinG}
                    onChange={(e) => setProteinG(e.target.value)}
                    placeholder="40"
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-2.5 py-2 text-sm text-aurel-ink tabular-figures focus:outline-none focus:border-aurel-gold"
                  />
                </div>
                <div>
                  <label htmlFor="meal-carbs" className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1">
                    Carbs (g)
                  </label>
                  <input
                    id="meal-carbs"
                    type="number"
                    min={0}
                    max={1000}
                    value={carbsG}
                    onChange={(e) => setCarbsG(e.target.value)}
                    placeholder="45"
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-2.5 py-2 text-sm text-aurel-ink tabular-figures focus:outline-none focus:border-aurel-gold"
                  />
                </div>
                <div>
                  <label htmlFor="meal-fat" className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1">
                    Fat (g)
                  </label>
                  <input
                    id="meal-fat"
                    type="number"
                    min={0}
                    max={500}
                    value={fatG}
                    onChange={(e) => setFatG(e.target.value)}
                    placeholder="16"
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-2.5 py-2 text-sm text-aurel-ink tabular-figures focus:outline-none focus:border-aurel-gold"
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              variant="outline"
              disabled={addMutation.isPending}
              data-testid="add-meal-submit-btn"
              className="w-full gap-2 border-aurel-gold/40 hover:border-aurel-gold"
            >
              <Plus className="w-4 h-4 text-aurel-gold" />
              <span>{addMutation.isPending ? 'Recording...' : 'Add to Dining Ledger'}</span>
            </Button>
          </form>
        </div>

        {/* RIGHT COLUMN (7 cols): TODAY'S MEAL LOGS + CURATED SUGGESTIONS */}
        <div className="lg:col-span-7 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-aurel-gold" />
                <p className="text-[11px] uppercase tracking-editorial text-aurel-muted">
                  Today’s Entries ({meals.length})
                </p>
              </div>
            </div>

            {meals.length === 0 ? (
              <div
                data-testid="dining-empty-meals"
                className="rounded-editorial border border-aurel-border bg-aurel-surface p-8 text-center space-y-2"
              >
                <p className="font-serif text-lg text-aurel-ink">
                  No meals recorded for {localDate} yet.
                </p>
                <p className="text-xs text-aurel-muted max-w-sm mx-auto">
                  Record a meal using the form or select a curated entry below to begin today’s Dining Ledger.
                </p>
              </div>
            ) : (
              <ul className="space-y-3" data-testid="meal-list">
                {meals.map((meal) => {
                  const isEditing = editingId === meal.id;
                  return (
                    <li
                      key={meal.id}
                      data-testid="meal-item-row"
                      className="aurel-card rounded-card p-4 space-y-3"
                    >
                      {isEditing ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={editDish}
                            onChange={(e) => setEditDish(e.target.value)}
                            data-testid="edit-meal-dish-input"
                            className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-1.5 text-sm text-aurel-ink"
                          />
                          <div className="grid grid-cols-4 gap-2">
                            <input
                              type="number"
                              value={editCalories}
                              onChange={(e) => setEditCalories(e.target.value)}
                              data-testid="edit-meal-cal-input"
                              placeholder="kcal"
                              className="rounded-lg bg-aurel-bg border border-aurel-border px-2 py-1.5 text-xs text-aurel-ink tabular-figures"
                            />
                            <input
                              type="number"
                              value={editProtein}
                              onChange={(e) => setEditProtein(e.target.value)}
                              placeholder="P (g)"
                              className="rounded-lg bg-aurel-bg border border-aurel-border px-2 py-1.5 text-xs text-aurel-ink tabular-figures"
                            />
                            <input
                              type="number"
                              value={editCarbs}
                              onChange={(e) => setEditCarbs(e.target.value)}
                              placeholder="C (g)"
                              className="rounded-lg bg-aurel-bg border border-aurel-border px-2 py-1.5 text-xs text-aurel-ink tabular-figures"
                            />
                            <input
                              type="number"
                              value={editFat}
                              onChange={(e) => setEditFat(e.target.value)}
                              placeholder="F (g)"
                              className="rounded-lg bg-aurel-bg border border-aurel-border px-2 py-1.5 text-xs text-aurel-ink tabular-figures"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              disabled={updateMutation.isPending}
                              onClick={() => handleSaveEdit(meal.id)}
                              data-testid="save-meal-edit-btn"
                              className="gap-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEditingId(null)}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                              {meal.meal_type || 'meal'}
                            </span>
                            <h3 className="font-serif text-base text-aurel-ink truncate mt-0.5">
                              {meal.dish_name}
                            </h3>
                            <p className="text-xs text-aurel-muted mt-1 tabular-figures">
                              {meal.calories} kcal · {meal.protein_g}g P · {meal.carbs_g}g C · {meal.fat_g}g F
                            </p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Edit ${meal.dish_name}`}
                              data-testid="edit-meal-btn"
                              onClick={() => startEdit(meal)}
                              className="p-2 rounded-lg text-aurel-muted hover:text-aurel-gold hover:bg-aurel-elevated transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${meal.dish_name}`}
                              data-testid="delete-meal-btn"
                              disabled={deleteMutation.isPending}
                              onClick={() => handleDeleteMeal(meal.id)}
                              className="p-2 rounded-lg text-aurel-muted hover:text-red-400 hover:bg-aurel-elevated transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* CURATED SUGGESTIONS (1-CLICK LOG TO SUPABASE) */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 px-1">
              <ChefHat className="w-4 h-4 text-aurel-gold" />
              <p className="text-[11px] uppercase tracking-editorial text-aurel-muted">
                Curated Table Selections
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CURATED_SUGGESTIONS.map((sug) => (
                <div
                  key={sug.id}
                  className="aurel-card rounded-card p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <span className="text-[9px] uppercase tracking-editorial text-aurel-gold">
                      {sug.meal_type}
                    </span>
                    <h3 className="font-serif text-sm text-aurel-ink mt-1 leading-snug">
                      {sug.dish_name}
                    </h3>
                    <p className="text-[11px] text-aurel-muted mt-1.5 tabular-figures">
                      {sug.calories} kcal · {sug.protein_g}g P
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={addMutation.isPending}
                    data-testid={`quick-add-${sug.id}`}
                    onClick={() => handleQuickAdd(sug)}
                    className="w-full text-xs"
                  >
                    Log Selection
                  </Button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
