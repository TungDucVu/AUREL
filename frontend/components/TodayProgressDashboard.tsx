'use client';

import React, { useState } from 'react';
import {
  Check,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  X,
  Calendar,
  Dumbbell,
  UtensilsCrossed,
  ArrowUpRight,
  RotateCcw,
  Camera,
  Gem,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BlackCard } from '@/components/BlackCard';
import { TransactionLedgerDrawer } from '@/components/TransactionLedgerDrawer';
import { UserWallet } from '@/lib/queries/useWallet';

interface TodayProgressProps {
  userId: string | null;
  memberName: string;
  timezone?: string;
  wallet: UserWallet | null | undefined;
  walletLoading: boolean;
  walletError: boolean;
  walletFetching?: boolean;
  onRefreshWallet: () => void;
  workout: {
    currentDay?: number;
    totalDays?: number;
    completedExercises: number;
    totalExercises: number;
    completedSets: number;
    totalSets: number;
    dayName: string;
  };
  macro: {
    calories: { current: number; total: number };
    protein: { current: number; total: number };
    carb: { current: number; total: number };
    fat: { current: number; total: number };
  };
  onGoToRegimen: () => void;
  onGoToDining: () => void;
  onGoToGallery: () => void;
  onOpenDiningConcierge: () => void;
  onReopenOnboarding?: () => void;
}

interface MonthData {
  name: string;
  year: number;
  totalDays: number;
  startDayOfWeek: number;
  completedCount: number;
  bestStreak: number;
  days: {
    dayNumber: number;
    completed: boolean;
    isToday?: boolean;
    isRestDay?: boolean;
    workoutType?: string;
  }[];
}

const historicalMonths: Record<number, MonthData> = {
  0: {
    name: 'October',
    year: 2026,
    totalDays: 31,
    startDayOfWeek: 3,
    completedCount: 22,
    bestStreak: 7,
    days: Array.from({ length: 31 }, (_, i) => {
      const day = i + 1;
      const isToday = day === 30;
      const isFuture = day > 30;
      const isRest = [4, 11, 18, 25, 6, 13, 20, 27].includes(day);
      const completed = !isFuture && !isRest && day <= 30;
      return {
        dayNumber: day,
        completed,
        isToday,
        isRestDay: isRest,
        workoutType: isRest ? 'Rest Day' : 'Scheduled Regimen',
      };
    }),
  },
  [-1]: {
    name: 'September',
    year: 2026,
    totalDays: 30,
    startDayOfWeek: 1,
    completedCount: 20,
    bestStreak: 6,
    days: Array.from({ length: 30 }, (_, i) => {
      const day = i + 1;
      const isRest = [3, 7, 10, 14, 17, 21, 24, 28].includes(day);
      return {
        dayNumber: day,
        completed: !isRest,
        isRestDay: isRest,
        workoutType: isRest ? 'Rest Day' : 'Scheduled Regimen',
      };
    }),
  },
  [-2]: {
    name: 'August',
    year: 2026,
    totalDays: 31,
    startDayOfWeek: 5,
    completedCount: 18,
    bestStreak: 5,
    days: Array.from({ length: 31 }, (_, i) => {
      const day = i + 1;
      const isRest = [2, 5, 9, 12, 16, 19, 23, 26, 30].includes(day);
      return {
        dayNumber: day,
        completed: !isRest,
        isRestDay: isRest,
        workoutType: isRest ? 'Rest Day' : 'Scheduled Regimen',
      };
    }),
  },
};

export const TodayProgressDashboard: React.FC<TodayProgressProps> = ({
  userId,
  memberName,
  timezone = 'UTC',
  wallet,
  walletLoading,
  walletError,
  walletFetching = false,
  onRefreshWallet,
  workout,
  macro,
  onGoToRegimen,
  onGoToDining,
  onGoToGallery,
  onOpenDiningConcierge,
  onReopenOnboarding,
}) => {
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [showLedgerDrawer, setShowLedgerDrawer] = useState(false);
  const [monthOffset, setMonthOffset] = useState(0);

  const currentMonth = historicalMonths[monthOffset] || historicalMonths[0];
  const workoutPct = Math.min(
    100,
    Math.round((workout.completedSets / Math.max(1, workout.totalSets)) * 100)
  );
  const calPct = Math.min(
    100,
    Math.round((macro.calories.current / Math.max(1, macro.calories.total)) * 100)
  );
  const proPct = Math.min(
    100,
    Math.round((macro.protein.current / Math.max(1, macro.protein.total)) * 100)
  );
  const carbPct = Math.min(
    100,
    Math.round((macro.carb.current / Math.max(1, macro.carb.total)) * 100)
  );
  const fatPct = Math.min(
    100,
    Math.round((macro.fat.current / Math.max(1, macro.fat.total)) * 100)
  );

  const regimenSettled = workout.completedSets >= Math.ceil(workout.totalSets * 0.75);
  const diningLogged = macro.calories.current > 0;

  return (
    <div className="space-y-6">
      {/* EDITORIAL PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-aurel-border pb-5">
        <div>
          <p className="text-[11px] uppercase tracking-luxury text-aurel-gold">
            Private Member Overview
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-aurel-ink mt-1">
            The Lounge
          </h1>
          <p className="text-sm text-aurel-muted mt-1">
            Earn through discipline. Spend on your taste. Build your collection.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={onOpenDiningConcierge}
            className="gap-2"
          >
            <Camera className="w-3.5 h-3.5 text-aurel-gold" />
            <span>Dining Concierge</span>
          </Button>
          {onReopenOnboarding && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onReopenOnboarding}
              className="gap-1.5 text-aurel-muted hover:text-aurel-ink"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Private Intake</span>
            </Button>
          )}
        </div>
      </div>

      {/* 12-COLUMN RESPONSIVE BENTO LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (5 cols on Desktop): THE BLACK CARD + DISCIPLINE STREAK */}
        <div className="lg:col-span-5 space-y-5">
          <BlackCard
            memberName={memberName}
            wallet={wallet}
            isLoading={walletLoading}
            isError={walletError}
            isFetching={walletFetching}
            onRetry={onRefreshWallet}
            onOpenLedger={() => setShowLedgerDrawer(true)}
          />

          <TransactionLedgerDrawer
            open={showLedgerDrawer}
            onOpenChange={setShowLedgerDrawer}
            userId={userId}
            wallet={wallet}
            timezone={timezone}
          />

          {/* DISCIPLINE STREAK DOT-MATRIX STRIP (CLICK FOR FULL CALENDAR) */}
          <button
            type="button"
            onClick={() => setShowCalendarModal(true)}
            className="w-full text-left aurel-card aurel-card-hover rounded-card p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-aurel-gold" />
                <span className="text-xs uppercase tracking-editorial text-aurel-ink font-medium">
                  Discipline Streak
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-aurel-gold tabular-figures">
                <span data-testid="lounge-current-streak">
                  {wallet ? wallet.current_streak : 0}{' '}
                  {wallet?.current_streak === 1 ? 'Day' : 'Days'}
                </span>
                <Maximize2 className="w-3.5 h-3.5 text-aurel-muted" />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {historicalMonths[0].days.slice(0, 30).map((d) => (
                <div
                  key={d.dayNumber}
                  title={`Day ${d.dayNumber}: ${d.workoutType}`}
                  className={`w-2.5 h-2.5 rounded-full transition-colors ${
                    d.isToday
                      ? 'bg-aurel-gold ring-2 ring-aurel-goldHighlight/60'
                      : d.completed
                      ? 'bg-aurel-gold/75'
                      : 'bg-aurel-elevated border border-aurel-border'
                  }`}
                />
              ))}
            </div>
            <p className="text-[11px] text-aurel-muted">
              October 2026 · 22 settled days · Select to inspect monthly archive
            </p>
          </button>

          {/* GALLERY QUICK ENTRY */}
          <button
            type="button"
            onClick={onGoToGallery}
            className="w-full text-left aurel-card aurel-card-hover rounded-card p-4 flex items-center justify-between group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-aurel-elevated border border-aurel-border flex items-center justify-center text-aurel-gold">
                <Gem className="w-4 h-4" />
              </div>
              <div>
                <p className="font-serif text-base text-aurel-ink">The Gallery</p>
                <p className="text-xs text-aurel-muted">
                  Preview the seven curated categories
                </p>
              </div>
            </div>
            <ArrowUpRight className="w-4 h-4 text-aurel-muted group-hover:text-aurel-gold transition-colors" />
          </button>
        </div>

        {/* RIGHT COLUMN (7 cols on Desktop): DAILY OBLIGATIONS + REGIMEN & DINING SUMMARIES */}
        <div className="lg:col-span-7 space-y-5">
          {/* DAILY OBLIGATIONS */}
          <section className="aurel-card rounded-editorial p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                  Today&apos;s Discipline
                </p>
                <h2 className="font-serif text-xl text-aurel-ink mt-0.5">
                  Daily Obligations
                </h2>
              </div>
              <span className="text-xs text-aurel-muted tabular-figures">
                {(regimenSettled ? 1 : 0) + (diningLogged ? 1 : 0)} / 2 Active
              </span>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                onClick={onGoToRegimen}
                className="w-full text-left rounded-xl bg-aurel-bg/70 border border-aurel-border hover:border-aurel-gold/40 p-4 flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                      regimenSettled
                        ? 'bg-aurel-gold text-aurel-espresso border-aurel-gold'
                        : 'border-aurel-border text-aurel-muted'
                    }`}
                  >
                    {regimenSettled ? (
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <Dumbbell className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-aurel-ink">
                      The Regimen — {workout.dayName}
                    </p>
                    <p className="text-xs text-aurel-muted tabular-figures mt-0.5">
                      {workout.completedSets} / {workout.totalSets} sets ·{' '}
                      {workout.completedExercises} / {workout.totalExercises} movements
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] uppercase tracking-editorial px-2.5 py-1 rounded-full border ${
                    regimenSettled
                      ? 'border-aurel-gold/40 text-aurel-gold bg-aurel-gold/10'
                      : 'border-aurel-border text-aurel-muted'
                  }`}
                >
                  {regimenSettled ? 'Settled' : 'In Progress'}
                </span>
              </button>

              <button
                type="button"
                onClick={onGoToDining}
                className="w-full text-left rounded-xl bg-aurel-bg/70 border border-aurel-border hover:border-aurel-gold/40 p-4 flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-8 h-8 rounded-full border flex items-center justify-center ${
                      diningLogged
                        ? 'bg-aurel-gold text-aurel-espresso border-aurel-gold'
                        : 'border-aurel-border text-aurel-muted'
                    }`}
                  >
                    {diningLogged ? (
                      <Check className="w-4 h-4 stroke-[2.5]" />
                    ) : (
                      <UtensilsCrossed className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-aurel-ink">
                      The Dining Ledger — Daily Balance
                    </p>
                    <p className="text-xs text-aurel-muted tabular-figures mt-0.5">
                      {macro.calories.current} / {macro.calories.total} kcal ·{' '}
                      {macro.protein.current}g Protein
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] uppercase tracking-editorial px-2.5 py-1 rounded-full border ${
                    diningLogged
                      ? 'border-aurel-gold/40 text-aurel-gold bg-aurel-gold/10'
                      : 'border-aurel-border text-aurel-muted'
                  }`}
                >
                  {diningLogged ? 'Logged' : 'Pending'}
                </span>
              </button>
            </div>
          </section>

          {/* TWO-COLUMN OVERVIEW: THE REGIMEN & THE DINING LEDGER */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* THE REGIMEN SUMMARY */}
            <section className="aurel-card rounded-editorial p-5 flex flex-col justify-between space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                    Session {workout.currentDay} of {workout.totalDays}
                  </p>
                  <h3 className="font-serif text-lg text-aurel-ink mt-0.5">
                    The Regimen
                  </h3>
                </div>
                <span className="font-serif text-2xl text-aurel-gold tabular-figures">
                  {workoutPct}%
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="h-1.5 w-full rounded-full bg-aurel-elevated overflow-hidden">
                  <div
                    className="h-full rounded-full bg-aurel-gold transition-all duration-500 ease-aurel"
                    style={{ width: `${workoutPct}%` }}
                  />
                </div>
                <p className="text-xs text-aurel-muted">
                  {workout.dayName} — {workout.completedSets} of {workout.totalSets} sets recorded.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={onGoToRegimen}
                className="w-full justify-between"
              >
                <span>Open The Regimen</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </section>

            {/* THE DINING LEDGER SUMMARY */}
            <section className="aurel-card rounded-editorial p-5 flex flex-col justify-between space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                    Informational Balance
                  </p>
                  <h3 className="font-serif text-lg text-aurel-ink mt-0.5">
                    The Dining Ledger
                  </h3>
                </div>
                <span className="font-serif text-2xl text-aurel-gold tabular-figures">
                  {calPct}%
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    label: 'Protein',
                    value: `${macro.protein.current} / ${macro.protein.total}g`,
                    pct: proPct,
                  },
                  {
                    label: 'Carbohydrates',
                    value: `${macro.carb.current} / ${macro.carb.total}g`,
                    pct: carbPct,
                  },
                  {
                    label: 'Fats',
                    value: `${macro.fat.current} / ${macro.fat.total}g`,
                    pct: fatPct,
                  },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-aurel-muted">{row.label}</span>
                      <span className="text-aurel-ink tabular-figures">{row.value}</span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-aurel-elevated overflow-hidden">
                      <div
                        className="h-full rounded-full bg-aurel-gold/80 transition-all duration-500 ease-aurel"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={onGoToDining}
                className="w-full justify-between"
              >
                <span>Open The Dining Ledger</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </section>
          </div>
        </div>
      </div>

      {/* DISCIPLINE STREAK FULL CALENDAR MODAL */}
      {showCalendarModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Discipline Streak Archive"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-editorial bg-aurel-surface border border-aurel-border p-6 space-y-5 shadow-aurel-card">
            <div className="flex items-center justify-between border-b border-aurel-border pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                  Discipline Archive
                </p>
                <h3 className="font-serif text-xl text-aurel-ink">
                  {currentMonth.name} {currentMonth.year}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close calendar"
                onClick={() => setShowCalendarModal(false)}
                className="p-1.5 rounded-lg bg-aurel-elevated text-aurel-muted hover:text-aurel-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                disabled={monthOffset <= -2}
                onClick={() => setMonthOffset((m) => Math.max(-2, m - 1))}
                className="p-2 rounded-lg border border-aurel-border text-aurel-ink disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-center text-xs text-aurel-muted tabular-figures">
                {currentMonth.completedCount} settled · Best streak {currentMonth.bestStreak}d
              </div>
              <button
                type="button"
                disabled={monthOffset >= 0}
                onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
                className="p-2 rounded-lg border border-aurel-border text-aurel-ink disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <span key={d} className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                  {d}
                </span>
              ))}
              {Array.from({ length: currentMonth.startDayOfWeek }).map((_, idx) => (
                <div key={`empty-${idx}`} />
              ))}
              {currentMonth.days.map((d) => (
                <div
                  key={d.dayNumber}
                  className={`aspect-square rounded-lg flex items-center justify-center text-xs tabular-figures border ${
                    d.isToday
                      ? 'bg-aurel-gold text-aurel-espresso border-aurel-goldHighlight font-semibold'
                      : d.completed
                      ? 'bg-aurel-elevated text-aurel-gold border-aurel-gold/30'
                      : 'bg-aurel-bg/50 text-aurel-muted/60 border-transparent'
                  }`}
                >
                  {d.dayNumber}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
