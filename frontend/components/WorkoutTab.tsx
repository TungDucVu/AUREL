'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Dumbbell,
  Check,
  Clock,
  ChevronRight,
  ArrowLeft,
  Play,
  Square,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  History,
  Timer,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/QueryProvider';
import { useAurelStore } from '@/lib/store';
import {
  useActiveWorkoutPlanQuery,
  useWorkoutSessionsQuery,
  useStartWorkoutSessionMutation,
  useUpdateSessionProgressMutation,
  useSettleWorkoutSessionMutation,
  useLogSelfReportedWorkoutMutation,
  WorkoutDayRow,
  SettlementResult,
  REGIMEN_MIN_MINUTES,
  REGIMEN_MAX_MINUTES,
  REGIMEN_SET_THRESHOLD,
} from '@/lib/queries/useRegimen';
import { formatPC } from '@/lib/queries/useWallet';
import { cn } from '@/lib/utils';

function formatElapsedMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export const WorkoutTab: React.FC = () => {
  const { userId } = useAuth();
  const { setShowOnboardingModal } = useAurelStore();

  const {
    data: activePlan,
    isLoading: planLoading,
    isError: planError,
    refetch: refetchPlan,
  } = useActiveWorkoutPlanQuery(userId);

  const {
    data: sessions = [],
    isLoading: sessionsLoading,
    isError: sessionsError,
    refetch: refetchSessions,
  } = useWorkoutSessionsQuery(userId);

  const startMutation = useStartWorkoutSessionMutation(userId);
  const updateProgressMutation = useUpdateSessionProgressMutation(userId);
  const settleMutation = useSettleWorkoutSessionMutation(userId);
  const selfReportMutation = useLogSelfReportedWorkoutMutation(userId);

  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [exerciseSetsMap, setExerciseSetsMap] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmEarlyEnd, setConfirmEarlyEnd] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<SettlementResult | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [restRemainingSec, setRestRemainingSec] = useState<number>(0);

  // Active unsettled server-timed session (persists across reloads)
  const activeSession = useMemo(
    () =>
      sessions.find((s) => s.settled_at === null && s.is_timer_session) ?? null,
    [sessions]
  );

  const settledSessions = useMemo(
    () => sessions.filter((s) => s.settled_at !== null),
    [sessions]
  );

  // Default selected day: active session's day if running, otherwise first day of active plan
  const days = activePlan?.workout_days ?? [];
  const selectedDay: WorkoutDayRow | null = useMemo(() => {
    if (days.length === 0) return null;
    if (activeSession?.workout_day_id) {
      const match = days.find((d) => d.id === activeSession.workout_day_id);
      if (match) return match;
    }
    if (selectedDayId) {
      const match = days.find((d) => d.id === selectedDayId);
      if (match) return match;
    }
    return days[0];
  }, [days, activeSession, selectedDayId]);

  // Display-only 1-second ticker while a timed session or rest timer is active
  useEffect(() => {
    if (!activeSession && restRemainingSec <= 0) return;
    const interval = setInterval(() => {
      setNowMs(Date.now());
      setRestRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [activeSession, restRemainingSec]);

  // Reset local exercise set map when switching sessions or days (hydrated from activeSession.completed_sets if reloaded)
  useEffect(() => {
    if (!selectedDay) return;
    if (activeSession && activeSession.workout_day_id === selectedDay.id) {
      // Distribute persisted completed_sets across exercises if local map is empty
      setExerciseSetsMap((prev) => {
        const currentSum = selectedDay.workout_day_exercises.reduce(
          (acc, ex) => acc + (prev[ex.id] || 0),
          0
        );
        if (currentSum === activeSession.completed_sets) return prev;
        let remaining = activeSession.completed_sets;
        const next: Record<string, number> = {};
        for (const ex of selectedDay.workout_day_exercises) {
          const take = Math.min(ex.sets, remaining);
          next[ex.id] = take;
          remaining -= take;
        }
        return next;
      });
    } else if (!activeSession) {
      setExerciseSetsMap({});
    }
  }, [activeSession?.id, activeSession?.completed_sets, selectedDay?.id]);

  // Compute server-anchored elapsed time (display only; server always computes authoritative duration)
  const elapsedSeconds = activeSession
    ? Math.max(0, Math.floor((nowMs - Date.parse(activeSession.started_at)) / 1000))
    : 0;
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const isSessionExpired =
    Boolean(activeSession) && elapsedMinutes > REGIMEN_MAX_MINUTES;

  const prescribedTotalSets = useMemo(() => {
    if (activeSession && activeSession.total_sets > 0) {
      return activeSession.total_sets;
    }
    if (!selectedDay) return 0;
    return selectedDay.workout_day_exercises.reduce((sum, ex) => sum + ex.sets, 0);
  }, [activeSession, selectedDay]);

  const completedSets = useMemo(() => {
    if (!selectedDay) return activeSession?.completed_sets ?? 0;
    const localSum = selectedDay.workout_day_exercises.reduce(
      (sum, ex) => sum + Math.min(ex.sets, exerciseSetsMap[ex.id] || 0),
      0
    );
    return activeSession ? Math.max(localSum, 0) : localSum;
  }, [selectedDay, exerciseSetsMap, activeSession]);

  const requiredSets =
    prescribedTotalSets > 0
      ? Math.ceil(prescribedTotalSets * REGIMEN_SET_THRESHOLD)
      : 0;

  const meetsVerificationWindow =
    Boolean(activeSession) &&
    !isSessionExpired &&
    elapsedMinutes >= REGIMEN_MIN_MINUTES &&
    (prescribedTotalSets > 0
      ? completedSets >= requiredSets
      : elapsedMinutes >= 20);

  const progressPct = Math.min(
    100,
    Math.round((completedSets / Math.max(1, prescribedTotalSets)) * 100)
  );

  const handleStartTimedSession = async () => {
    if (!selectedDay || activeSession) return;
    setActionError(null);
    setLastReceipt(null);
    setConfirmEarlyEnd(false);
    try {
      await startMutation.mutateAsync({
        workoutDayId: selectedDay.id,
        sessionLabel: `${selectedDay.day_name} — ${selectedDay.focus_muscle_group || 'Scheduled Regimen'}`,
        totalSets: prescribedTotalSets,
      });
      setExerciseSetsMap({});
      setNowMs(Date.now());
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to start timed session.'
      );
    }
  };

  const handleToggleExerciseSet = async (exerciseId: string, setIndex: number) => {
    if (!selectedDay) return;
    const current = exerciseSetsMap[exerciseId] || 0;
    const nextForExercise = setIndex < current ? setIndex : setIndex + 1;
    const nextMap = { ...exerciseSetsMap, [exerciseId]: nextForExercise };
    setExerciseSetsMap(nextMap);

    if (activeSession && !isSessionExpired) {
      setActionError(null);
      const nextTotalCompleted = selectedDay.workout_day_exercises.reduce(
        (sum, ex) => sum + Math.min(ex.sets, nextMap[ex.id] || 0),
        0
      );
      try {
        await updateProgressMutation.mutateAsync({
          sessionId: activeSession.id,
          completedSets: nextTotalCompleted,
        });
      } catch (err) {
        setActionError(
          err instanceof Error ? err.message : 'Failed to sync set progress.'
        );
      }
    }
  };

  const handleSettleSession = async () => {
    if (!activeSession || settleMutation.isPending) return;
    setActionError(null);
    try {
      const receipt = await settleMutation.mutateAsync({
        sessionId: activeSession.id,
      });
      setLastReceipt(receipt);
      setConfirmEarlyEnd(false);
      setRestRemainingSec(0);
      setExerciseSetsMap({});
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to settle session.'
      );
    }
  };

  const handleLogSelfReported = async () => {
    if (!selectedDay || activeSession || selfReportMutation.isPending) return;
    setActionError(null);
    setLastReceipt(null);
    try {
      const logged = await selfReportMutation.mutateAsync({
        workoutDayId: selectedDay.id,
        sessionLabel: `${selectedDay.day_name} — ${selectedDay.focus_muscle_group || 'Self-Reported'}`,
        completedSets: completedSets > 0 ? completedSets : prescribedTotalSets,
        totalSets: prescribedTotalSets,
      });
      setLastReceipt({
        session_id: logged.id,
        verification_status: 'self_reported',
        duration_minutes: 0,
        settled_at: logged.settled_at ?? new Date().toISOString(),
        credited_pc: 0,
        ledger_id: null,
      });
      setExerciseSetsMap({});
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to record self-reported log.'
      );
    }
  };

  if (planLoading || sessionsLoading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-20 rounded-editorial bg-aurel-surface border border-aurel-border animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-72 rounded-editorial bg-aurel-surface border border-aurel-border animate-pulse" />
          <div className="lg:col-span-7 h-96 rounded-editorial bg-aurel-surface border border-aurel-border animate-pulse" />
        </div>
      </div>
    );
  }

  if (planError || sessionsError) {
    return (
      <div className="rounded-editorial border border-aurel-border bg-aurel-surface p-8 text-center space-y-3">
        <AlertCircle className="w-6 h-6 text-aurel-gold mx-auto" />
        <h2 className="font-serif text-xl text-aurel-ink">
          Unable to load The Regimen
        </h2>
        <p className="text-sm text-aurel-muted max-w-md mx-auto">
          We could not retrieve your training schedule or active sessions. Please retry.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void refetchPlan();
            void refetchSessions();
          }}
          className="gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  if (!activePlan || days.length === 0) {
    return (
      <div className="rounded-editorial border border-aurel-border bg-aurel-surface p-8 text-center space-y-4">
        <Dumbbell className="w-6 h-6 text-aurel-gold mx-auto" />
        <h2 className="font-serif text-2xl text-aurel-ink">
          No Active Regimen Plan
        </h2>
        <p className="text-sm text-aurel-muted max-w-md mx-auto">
          Complete your Private Intake to initialize your bespoke AUREL training split and unlock server-timed Prestige Credit sessions.
        </p>
        <Button
          variant="default"
          onClick={() => setShowOnboardingModal(true)}
        >
          Open Private Intake
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-aurel-border pb-5">
        <div>
          <p className="text-[11px] uppercase tracking-luxury text-aurel-gold">
            {activePlan.split_name} · {activePlan.days_per_week} Days / Week
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-aurel-ink mt-1">
            The Regimen
          </h1>
          <p className="text-sm text-aurel-muted mt-1">
            Server-timed discipline, settled with cryptographic integrity.
          </p>
        </div>

        <div className="aurel-card rounded-xl px-4 py-2.5 inline-flex items-center gap-4 self-start sm:self-auto">
          <div>
            <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
              Prescribed Sets
            </p>
            <p
              data-testid="regimen-set-progress"
              className="font-serif text-lg text-aurel-gold tabular-figures leading-tight"
            >
              {completedSets} / {prescribedTotalSets} Sets
            </p>
          </div>
          <div className="w-px h-7 bg-aurel-border" />
          <span className="font-serif text-xl text-aurel-ink tabular-figures">
            {progressPct}%
          </span>
        </div>
      </div>

      {/* Inline Action Error */}
      {actionError && (
        <div
          role="alert"
          data-testid="regimen-error-banner"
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

      {/* Settlement Receipt Banner */}
      {lastReceipt && (
        <div
          data-testid="settlement-receipt"
          className={cn(
            'rounded-editorial border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
            lastReceipt.verification_status === 'verified_timer'
              ? 'bg-gradient-to-r from-[#231A14] to-[#17110D] border-aurel-gold/50 shadow-aurel-gold'
              : 'bg-aurel-surface border-aurel-border'
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                'w-9 h-9 rounded-full border flex items-center justify-center shrink-0 mt-0.5',
                lastReceipt.verification_status === 'verified_timer'
                  ? 'border-aurel-gold/50 bg-aurel-gold/15 text-aurel-gold'
                  : 'border-aurel-border bg-aurel-elevated text-aurel-muted'
              )}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
                {lastReceipt.verification_status === 'verified_timer'
                  ? 'Verified Timer Settlement'
                  : 'Self-Reported Archive'}
              </p>
              <h2 className="font-serif text-xl text-aurel-ink mt-0.5">
                {lastReceipt.credited_pc > 0
                  ? `+${formatPC(lastReceipt.credited_pc)} PC Credited to The Black Card`
                  : lastReceipt.verification_status === 'verified_timer'
                  ? 'Session Settled · Daily Workout Privilege Already Claimed'
                  : 'Session Archived · 0 PC'}
              </h2>
              <p className="text-xs text-aurel-muted mt-1 tabular-figures">
                {lastReceipt.verification_status === 'verified_timer'
                  ? `Server-verified duration: ${lastReceipt.duration_minutes} min.`
                  : 'Self-reported or outside the 10–240 min / 75% set verification window. Self-reported logs do not earn Prestige Credits.'}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLastReceipt(null)}
            className="self-end sm:self-center text-aurel-muted hover:text-aurel-ink"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* Desktop Split View / Mobile Switch View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: SCHEDULED DAYS + RECENT SESSIONS */}
        <section
          className={`lg:col-span-5 space-y-5 ${
            mobileDetailOpen ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-editorial text-aurel-muted px-1">
              Scheduled Protocol
            </p>
            <div className="space-y-2.5">
              {days.map((day) => {
                const isSelected = selectedDay?.id === day.id;
                const isActiveDay = activeSession?.workout_day_id === day.id;
                const dayTotalSets = day.workout_day_exercises.reduce(
                  (s, e) => s + e.sets,
                  0
                );
                const settledCount = settledSessions.filter(
                  (s) => s.workout_day_id === day.id
                ).length;

                return (
                  <button
                    key={day.id}
                    type="button"
                    disabled={Boolean(activeSession && !isActiveDay)}
                    onClick={() => {
                      setSelectedDayId(day.id);
                      setMobileDetailOpen(true);
                    }}
                    data-testid={`regimen-day-${day.day_number}`}
                    className={cn(
                      'w-full text-left rounded-card p-4 border transition-all duration-300 ease-aurel flex items-center justify-between gap-3',
                      isSelected
                        ? 'bg-aurel-elevated border-aurel-gold/50 shadow-aurel-gold'
                        : activeSession && !isActiveDay
                        ? 'bg-aurel-surface/50 border-aurel-border/50 opacity-55 cursor-not-allowed'
                        : 'aurel-card aurel-card-hover'
                    )}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={cn(
                          'w-9 h-9 rounded-full border flex items-center justify-center shrink-0 text-xs tabular-figures',
                          isActiveDay
                            ? 'bg-aurel-gold text-aurel-espresso border-aurel-gold font-semibold'
                            : settledCount > 0
                            ? 'bg-aurel-gold/15 text-aurel-gold border-aurel-gold/45'
                            : 'bg-aurel-bg text-aurel-muted border-aurel-border'
                        )}
                      >
                        {isActiveDay ? (
                          <Timer className="w-4 h-4" />
                        ) : settledCount > 0 ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <span>0{day.day_number}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-serif text-base text-aurel-ink truncate">
                            {day.day_name}
                          </p>
                          {isActiveDay && (
                            <span className="px-2 py-0.5 rounded-full bg-aurel-gold/15 border border-aurel-gold/40 text-[9px] uppercase tracking-editorial text-aurel-goldHighlight">
                              Live
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-aurel-muted truncate mt-0.5">
                          {day.focus_muscle_group || 'Scheduled Training'}
                        </p>
                        <p className="text-[10px] text-aurel-muted/80 mt-1 tabular-figures">
                          {day.workout_day_exercises.length} exercises · {dayTotalSets} sets
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-aurel-muted shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Settled Sessions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2 px-1">
              <History className="w-3.5 h-3.5 text-aurel-gold" />
              <p className="text-[11px] uppercase tracking-editorial text-aurel-muted">
                Recent Sessions ({settledSessions.length})
              </p>
            </div>

            {settledSessions.length === 0 ? (
              <div className="rounded-card border border-aurel-border bg-aurel-surface p-4 text-xs text-aurel-muted">
                No settled sessions recorded yet. Start a server-timed session to earn Prestige Credits.
              </div>
            ) : (
              <ul className="space-y-2" data-testid="recent-sessions-list">
                {settledSessions.slice(0, 6).map((s) => (
                  <li
                    key={s.id}
                    data-testid="recent-session-row"
                    className="rounded-xl border border-aurel-border bg-aurel-surface px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-aurel-ink truncate">
                        {s.session_label || 'Regimen Session'}
                      </p>
                      <p className="text-[10px] text-aurel-muted mt-0.5 tabular-figures">
                        {s.session_date} · {s.completed_sets}/{s.total_sets} sets
                        {s.duration_minutes !== null ? ` · ${s.duration_minutes} min` : ''}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full border text-[9px] uppercase tracking-editorial shrink-0',
                        s.verification_status === 'verified_timer'
                          ? 'border-aurel-gold/45 bg-aurel-gold/10 text-aurel-goldHighlight'
                          : 'border-aurel-border bg-aurel-elevated text-aurel-muted'
                      )}
                    >
                      {s.verification_status === 'verified_timer'
                        ? 'Verified'
                        : 'Self-Reported'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: ACTIVE SERVER-TIMED SESSION + EXERCISE CHECKLIST */}
        <section
          className={`lg:col-span-7 space-y-5 ${
            mobileDetailOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileDetailOpen(false)}
            className="lg:hidden inline-flex items-center gap-1.5 text-xs uppercase tracking-editorial text-aurel-gold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Schedule</span>
          </button>

          {selectedDay && (
            <>
              {/* SERVER-TIMED SESSION CONTROL CARD */}
              <div
                data-testid="session-control-card"
                className="rounded-editorial border border-aurel-border bg-aurel-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
                      {selectedDay.day_name}
                    </p>
                    <h2 className="font-serif text-2xl text-aurel-ink mt-0.5">
                      {selectedDay.focus_muscle_group || 'Scheduled Regimen'}
                    </h2>
                    <p className="text-xs text-aurel-muted mt-1">
                      {activeSession
                        ? isSessionExpired
                          ? 'Session exceeded 240-minute verification window.'
                          : `Server timer active · Target: ${REGIMEN_MIN_MINUTES}–${REGIMEN_MAX_MINUTES} min & ≥ ${requiredSets}/${prescribedTotalSets} sets.`
                        : `Complete a server-timed session (${REGIMEN_MIN_MINUTES}–${REGIMEN_MAX_MINUTES} min, ≥ 75% sets) to earn +120 PC once per local day.`}
                    </p>
                  </div>

                  {activeSession && (
                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                        Server Elapsed
                      </p>
                      <p
                        data-testid="active-session-timer"
                        className={cn(
                          'font-serif text-3xl tabular-figures leading-none mt-1',
                          isSessionExpired ? 'text-red-400' : 'text-aurel-goldHighlight'
                        )}
                      >
                        {formatElapsedMMSS(elapsedSeconds)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Active Progress Bar + Rest Timer */}
                {activeSession && !isSessionExpired && (
                  <div className="space-y-3 pt-1">
                    <div className="h-1.5 w-full rounded-full bg-aurel-elevated overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-aurel-gold to-aurel-goldHighlight transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-aurel-muted">
                      <span className="tabular-figures">
                        {updateProgressMutation.isPending
                          ? 'Syncing progress...'
                          : `${completedSets} of ${prescribedTotalSets} sets saved (${requiredSets} required)`}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-aurel-gold" />
                        {restRemainingSec > 0 ? (
                          <button
                            type="button"
                            onClick={() => setRestRemainingSec(0)}
                            className="px-2.5 py-0.5 rounded-full bg-aurel-gold/15 border border-aurel-gold/40 text-aurel-goldHighlight tabular-figures"
                          >
                            Rest {formatElapsedMMSS(restRemainingSec)} · Clear
                          </button>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] uppercase tracking-editorial">
                              Rest:
                            </span>
                            {[60, 90, 120].map((sec) => (
                              <button
                                key={sec}
                                type="button"
                                onClick={() => setRestRemainingSec(sec)}
                                className="px-2 py-0.5 rounded-md border border-aurel-border bg-aurel-bg hover:border-aurel-gold/40 text-[10px] text-aurel-ink tabular-figures"
                              >
                                {sec}s
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                {!activeSession ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      variant="default"
                      onClick={handleStartTimedSession}
                      disabled={startMutation.isPending}
                      data-testid="start-timed-session-btn"
                      className="gap-2"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {startMutation.isPending
                          ? 'Starting Session...'
                          : 'Start Timed Session'}
                      </span>
                    </Button>

                    <Button
                      variant="outline"
                      onClick={handleLogSelfReported}
                      disabled={selfReportMutation.isPending}
                      data-testid="log-self-reported-btn"
                      className="gap-2 text-aurel-muted hover:text-aurel-ink"
                    >
                      <span>
                        {selfReportMutation.isPending
                          ? 'Archiving...'
                          : 'Log Self-Reported (0 PC)'}
                      </span>
                    </Button>
                  </div>
                ) : isSessionExpired ? (
                  <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-red-200">
                      This session exceeded the 240-minute verification window. Archive it as Self-Reported (0 PC) to begin a new session.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSettleSession}
                      disabled={settleMutation.isPending}
                      data-testid="close-expired-session-btn"
                      className="shrink-0"
                    >
                      {settleMutation.isPending
                        ? 'Closing...'
                        : 'Close Expired Session (0 PC)'}
                    </Button>
                  </div>
                ) : confirmEarlyEnd && !meetsVerificationWindow ? (
                  <div
                    data-testid="early-end-confirmation"
                    className="rounded-xl border border-aurel-gold/35 bg-aurel-bg p-4 space-y-3"
                  >
                    <p className="text-xs text-aurel-ink leading-relaxed">
                      Ending now ({elapsedMinutes} min, {completedSets}/{prescribedTotalSets} sets) does not meet the 10-minute and 75% set threshold. The session will be archived as{' '}
                      <strong className="text-aurel-gold">Self-Reported (0 PC)</strong>.
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSettleSession}
                        disabled={settleMutation.isPending}
                        data-testid="confirm-early-settle-btn"
                      >
                        {settleMutation.isPending
                          ? 'Archiving...'
                          : 'Confirm Archive (0 PC)'}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmEarlyEnd(false)}
                      >
                        Continue Training
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {meetsVerificationWindow ? (
                      <Button
                        variant="default"
                        onClick={handleSettleSession}
                        disabled={settleMutation.isPending}
                        data-testid="settle-session-btn"
                        className="gap-2"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {settleMutation.isPending
                            ? 'Settling Session...'
                            : 'Settle Verified Session'}
                        </span>
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => setConfirmEarlyEnd(true)}
                        disabled={settleMutation.isPending}
                        data-testid="end-early-btn"
                        className="gap-2 text-aurel-muted hover:text-aurel-ink"
                      >
                        <Square className="w-3.5 h-3.5" />
                        <span>End Session Early (0 PC)</span>
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* EXERCISE CHECKLIST */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <p className="text-[11px] uppercase tracking-editorial text-aurel-muted">
                    Prescribed Movements
                  </p>
                  {!activeSession && (
                    <span className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                      Start timer to record verified sets
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {selectedDay.workout_day_exercises.map((exercise, idx) => {
                    const doneSets = exerciseSetsMap[exercise.id] || 0;
                    const isComplete = doneSets >= exercise.sets;

                    return (
                      <div
                        key={exercise.id}
                        data-testid={`exercise-card-${idx}`}
                        className={cn(
                          'rounded-card border p-4 sm:p-5 transition-colors space-y-3',
                          isComplete
                            ? 'bg-aurel-elevated/80 border-aurel-gold/45'
                            : 'aurel-card'
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                              {exercise.target_muscle || 'Primary Focus'}
                            </p>
                            <h3 className="font-serif text-lg text-aurel-ink mt-0.5">
                              {exercise.exercise_name}
                            </h3>
                            <p className="text-xs text-aurel-muted mt-0.5 tabular-figures">
                              {exercise.sets} sets · {exercise.rep_range || '8–12'} reps
                            </p>
                          </div>

                          <span className="text-xs text-aurel-gold tabular-figures shrink-0">
                            {doneSets}/{exercise.sets}
                          </span>
                        </div>

                        {/* Set Checkboxes */}
                        <div className="flex flex-wrap gap-2">
                          {Array.from({ length: exercise.sets }).map((_, setIdx) => {
                            const checked = setIdx < doneSets;
                            return (
                              <button
                                key={setIdx}
                                type="button"
                                disabled={!activeSession || isSessionExpired}
                                onClick={() =>
                                  handleToggleExerciseSet(exercise.id, setIdx)
                                }
                                data-testid={`set-btn-${idx}-${setIdx}`}
                                aria-label={`${exercise.exercise_name} Set ${setIdx + 1}`}
                                aria-pressed={checked}
                                className={cn(
                                  'px-3.5 py-2 rounded-lg border text-xs font-medium tabular-figures transition-all flex items-center gap-1.5',
                                  checked
                                    ? 'bg-aurel-gold text-aurel-espresso border-aurel-gold'
                                    : activeSession && !isSessionExpired
                                    ? 'bg-aurel-bg border-aurel-border text-aurel-ink hover:border-aurel-gold/50'
                                    : 'bg-aurel-bg/50 border-aurel-border/50 text-aurel-muted opacity-60 cursor-not-allowed'
                                )}
                              >
                                {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                                <span>Set {setIdx + 1}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
