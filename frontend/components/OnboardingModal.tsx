'use client';

import React, { useEffect, useState } from 'react';
import { WheelPicker } from './WheelPicker';
import { ArrowRight, ArrowLeft, Check, Globe, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { completeOnboardingAction } from '@/app/actions/onboarding';
import type { IntakeCompletionPayload } from '@/lib/store';

interface OnboardingModalProps {
  isOpen: boolean;
  initialName?: string;
  initialTimezone?: string;
  onClose?: () => void;
  onComplete: (data: IntakeCompletionPayload) => void;
}

const TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Singapore',
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  initialName = 'Vu Minh',
  initialTimezone = 'Asia/Ho_Chi_Minh',
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Member Identity & Timezone
  const [memberName, setMemberName] = useState<string>(initialName);
  const [timezone, setTimezone] = useState<string>(initialTimezone);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMemberName(initialName);
      setTimezone(initialTimezone);
      setSaveError(null);
    }
  }, [isOpen, initialName, initialTimezone]);

  // Step 2: Biometrics (Zero-Keyboard)
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [age, setAge] = useState<number>(24);
  const [heightCm, setHeightCm] = useState<number>(172);
  const [weightKg, setWeightKg] = useState<number>(68);

  // Step 3: Objective & Weekly Schedule
  const [goal, setGoal] = useState<'bulk' | 'cut' | 'recomp' | 'strength'>('bulk');
  const [days, setDays] = useState<number>(4);

  if (!isOpen) return null;

  const calculateMetrics = () => {
    const bmr = Math.round(
      10 * weightKg + 6.25 * heightCm - 5 * age + (gender === 'Male' ? 5 : -161)
    );
    const pal = days >= 5 ? 1.7 : days >= 4 ? 1.55 : 1.375;
    const tdee = Math.round(bmr * pal);
    return { bmr, tdee };
  };

  const handleFinish = async () => {
    setSaveError(null);
    setSaving(true);
    const { bmr, tdee } = calculateMetrics();
    const payload: IntakeCompletionPayload = {
      memberName: memberName.trim() || initialName,
      timezone,
      gender,
      age,
      height_cm: heightCm,
      weight_kg: weightKg,
      primary_goal: goal,
      workout_days_per_week: days,
      calculatedBmr: bmr,
      calculatedTdee: tdee,
    };

    try {
      const res = await completeOnboardingAction(payload);
      if (!res.ok) {
        setSaveError(res.error || 'Unable to save onboarding details.');
        return;
      }
      onComplete(payload);
      setStep(1);
    } catch {
      setSaveError('Network error while saving dossier. Please retry.');
    } finally {
      setSaving(false);
    }
  };

  const ageItems = Array.from({ length: 55 }, (_, i) => i + 16);
  const heightItems = Array.from({ length: 71 }, (_, i) => i + 140);
  const weightItems = Array.from({ length: 101 }, (_, i) => i + 40);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AUREL Private Intake"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-editorial bg-aurel-surface border border-aurel-border p-6 sm:p-7 shadow-aurel-card space-y-6 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-aurel-border pb-4">
          <div>
            <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
              AUREL · Private Intake · Step 0{step} / 03
            </p>
            <h2 className="font-serif text-2xl text-aurel-ink mt-1">
              {step === 1 && 'Personalize Your Dossier'}
              {step === 2 && 'Baseline Biometrics'}
              {step === 3 && 'Objective & Weekly Cadence'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close intake"
            onClick={() => {
              if (onClose) onClose();
            }}
            className="p-1.5 rounded-lg bg-aurel-elevated text-aurel-muted hover:text-aurel-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 w-full rounded-full bg-aurel-elevated overflow-hidden">
          <div
            className="h-full bg-aurel-gold transition-all duration-300 ease-aurel"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* STEP 1: MEMBER NAME & TIMEZONE */}
        {step === 1 && (
          <div className="space-y-4">
            <p className="text-xs text-aurel-muted leading-relaxed">
              Your name appears on The Black Card and inside The Dossier. Your account timezone anchors daily obligations and discipline streaks.
            </p>
            <label className="block space-y-1.5">
              <span className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                Cardholder Name
              </span>
              <input
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Your full name"
                className="w-full rounded-xl bg-aurel-bg border border-aurel-border px-3.5 py-2.5 text-sm text-aurel-ink focus:outline-none focus:border-aurel-gold"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[10px] uppercase tracking-editorial text-aurel-gold flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Account Timezone</span>
              </span>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-xl bg-aurel-bg border border-aurel-border px-3.5 py-2.5 text-sm text-aurel-ink focus:outline-none focus:border-aurel-gold"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {/* STEP 2: BIOMETRICS */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2.5">
              {(['Male', 'Female'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`py-2.5 rounded-xl text-xs uppercase tracking-editorial border transition ${
                    gender === g
                      ? 'bg-aurel-elevated text-aurel-gold border-aurel-gold/50 font-medium'
                      : 'bg-aurel-bg text-aurel-muted border-aurel-border'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <WheelPicker
                label="Age"
                items={ageItems}
                value={age}
                onChange={setAge}
                unit="yr"
              />
              <WheelPicker
                label="Height"
                items={heightItems}
                value={heightCm}
                onChange={setHeightCm}
                unit="cm"
              />
              <WheelPicker
                label="Weight"
                items={weightItems}
                value={weightKg}
                onChange={setWeightKg}
                unit="kg"
              />
            </div>
          </div>
        )}

        {/* STEP 3: OBJECTIVE & SCHEDULE */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'bulk', label: 'Lean Hypertrophy', sub: 'Build muscle mass' },
                  { id: 'cut', label: 'Definition', sub: 'Gradual fat reduction' },
                  { id: 'recomp', label: 'Recomposition', sub: 'Refine physique' },
                  { id: 'strength', label: 'Strength', sub: 'Peak performance' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGoal(opt.id)}
                  className={`p-3.5 rounded-xl text-left border transition ${
                    goal === opt.id
                      ? 'bg-aurel-elevated border-aurel-gold/50'
                      : 'bg-aurel-bg border-aurel-border'
                  }`}
                >
                  <p className="font-serif text-sm text-aurel-ink">{opt.label}</p>
                  <p className="text-[11px] text-aurel-muted mt-0.5">{opt.sub}</p>
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                Scheduled Sessions Per Week
              </p>
              <div className="grid grid-cols-5 gap-2">
                {[2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDays(d)}
                    className={`py-2.5 rounded-xl text-sm tabular-figures border transition ${
                      days === d
                        ? 'bg-aurel-gold text-aurel-espresso border-aurel-goldHighlight font-semibold'
                        : 'bg-aurel-bg text-aurel-muted border-aurel-border'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {saveError && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-aurel-ink"
          >
            {saveError}
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-aurel-border">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
              className="gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <Button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              className="gap-1.5"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving Dossier…' : 'Complete Intake'}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
