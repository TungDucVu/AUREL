'use client';

import React, { useState } from 'react';
import {
  User,
  Activity,
  Heart,
  ShieldAlert,
  Settings,
  Edit3,
  Check,
  X,
  RotateCcw,
  Camera,
  Globe,
  Sun,
  Moon,
  LogOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAurelStore, type MemberDossierState } from '@/lib/store';
import { useAuth } from '@/components/QueryProvider';
import { useProfileQuery } from '@/lib/queries/useProfile';
import { useBodyCheckinsQuery } from '@/lib/queries/useBodyLedger';
import { BodyLedgerModal } from '@/components/BodyLedgerModal';

interface ProfileTabProps {
  onReopenOnboarding: () => void;
  onOpenBodyLedger: () => void;
}

const TIMEZONE_OPTIONS = [
  'Asia/Ho_Chi_Minh',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Singapore',
];

export const ProfileTab: React.FC<ProfileTabProps> = ({
  onReopenOnboarding,
  onOpenBodyLedger,
}) => {
  const { user, userId, signOut } = useAuth();
  const { data: dbProfile } = useProfileQuery(userId);
  const { data: bodyCheckins = [] } = useBodyCheckinsQuery(userId);
  const { member, updateMember, theme, setTheme } = useAurelStore();
  const [editingCard, setEditingCard] = useState<number | null>(null);
  const [showBodyLedgerModal, setShowBodyLedgerModal] = useState(false);
  const [draft, setDraft] = useState<MemberDossierState>(member);

  const effectiveName = dbProfile?.display_name || user?.email?.split('@')[0] || member.name;
  const effectiveTimezone = dbProfile?.timezone || member.timezone;
  const effectiveHeight = Number(dbProfile?.height_cm ?? member.height);
  const effectiveWeight = Number(dbProfile?.weight_kg ?? member.weight);
  const effectiveAge = dbProfile?.age ?? member.age;
  const effectiveInitials = effectiveName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AU';

  const bmi = (
    effectiveWeight / Math.pow(Math.max(1, effectiveHeight) / 100, 2)
  ).toFixed(1);

  const openEdit = (cardId: number) => {
    setDraft(member);
    setEditingCard(cardId);
  };

  const handleConfirm = () => {
    updateMember(draft);
    setEditingCard(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-aurel-border pb-5">
        <div>
          <p className="text-[11px] uppercase tracking-luxury text-aurel-gold">
            Private Member Profile
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-aurel-ink mt-1">
            The Dossier
          </h1>
          <p className="text-sm text-aurel-muted mt-1">
            Biometrics, health notes, timezone preferences, and The Body Ledger.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="open-body-ledger-btn"
            onClick={() => setShowBodyLedgerModal(true)}
            className="gap-2"
          >
            <Camera className="w-3.5 h-3.5 text-aurel-gold" />
            <span>The Body Ledger</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReopenOnboarding}
            className="gap-1.5 text-aurel-muted hover:text-aurel-ink"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Re-run Intake</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => signOut()}
            className="gap-1.5 text-aurel-muted hover:text-aurel-ink"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>

      {/* 5 INTERACTIVE DATA CARDS IN RESPONSIVE 2-COL GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* CARD 1: IDENTITY & OBJECTIVE */}
        <article className="aurel-card aurel-card-hover rounded-editorial p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-aurel-gold" />
              <span className="text-[11px] uppercase tracking-editorial text-aurel-gold">
                01 · Identity &amp; Objective
              </span>
            </div>
            <button
              type="button"
              onClick={() => openEdit(1)}
              className="text-xs text-aurel-muted hover:text-aurel-gold inline-flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-aurel-elevated border border-aurel-gold/50 flex items-center justify-center font-serif text-xl text-aurel-gold shrink-0">
              {effectiveInitials}
            </div>
            <div>
              <h2 className="font-serif text-xl text-aurel-ink">{effectiveName}</h2>
              <p className="text-xs text-aurel-muted mt-0.5">
                {member.gender} · {effectiveAge} yrs · {member.frequency}
              </p>
              <p className="text-xs text-aurel-gold mt-1">{member.goal}</p>
            </div>
          </div>
        </article>

        {/* CARD 2: BIOMETRICS */}
        <article className="aurel-card aurel-card-hover rounded-editorial p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-aurel-gold" />
              <span className="text-[11px] uppercase tracking-editorial text-aurel-gold">
                02 · Biometrics
              </span>
            </div>
            <button
              type="button"
              onClick={() => openEdit(2)}
              className="text-xs text-aurel-muted hover:text-aurel-gold inline-flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: 'Height', value: `${effectiveHeight} cm` },
              { label: 'Weight', value: `${effectiveWeight} ${member.weightUnit}` },
              { label: 'Body Fat', value: `${member.bodyFat}%` },
              { label: 'BMI', value: bmi },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-aurel-bg border border-aurel-border py-3 px-1.5"
              >
                <p className="font-serif text-base text-aurel-ink tabular-figures">
                  {item.value}
                </p>
                <p className="text-[10px] uppercase tracking-wide text-aurel-muted mt-0.5">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </article>

        {/* CARD 3: HEALTH & METABOLIC METRICS */}
        <article className="aurel-card aurel-card-hover rounded-editorial p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Heart className="w-4 h-4 text-aurel-gold" />
              <span className="text-[11px] uppercase tracking-editorial text-aurel-gold">
                03 · Metabolic Profile
              </span>
            </div>
            <button
              type="button"
              onClick={() => openEdit(3)}
              className="text-xs text-aurel-muted hover:text-aurel-gold inline-flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-aurel-bg border border-aurel-border py-3 px-2">
              <p className="font-serif text-base text-aurel-ink tabular-figures">
                {member.bmr}
              </p>
              <p className="text-[10px] text-aurel-muted uppercase">BMR (kcal)</p>
            </div>
            <div className="rounded-xl bg-aurel-bg border border-aurel-border py-3 px-2">
              <p className="font-serif text-base text-aurel-gold tabular-figures">
                {member.tdee}
              </p>
              <p className="text-[10px] text-aurel-muted uppercase">TDEE (kcal)</p>
            </div>
            <div className="rounded-xl bg-aurel-bg border border-aurel-border py-3 px-2">
              <p className="font-serif text-base text-aurel-ink tabular-figures">
                {member.restingHeartRate} bpm
              </p>
              <p className="text-[10px] text-aurel-muted uppercase">Resting HR</p>
            </div>
          </div>
          <p className="text-xs text-aurel-muted">{member.activityLevel}</p>
        </article>

        {/* CARD 4: INJURIES & DIETARY NOTES */}
        <article className="aurel-card aurel-card-hover rounded-editorial p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-aurel-gold" />
              <span className="text-[11px] uppercase tracking-editorial text-aurel-gold">
                04 · Injuries &amp; Dietary Notes
              </span>
            </div>
            <button
              type="button"
              onClick={() => openEdit(4)}
              className="text-xs text-aurel-muted hover:text-aurel-gold inline-flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-aurel-bg border border-aurel-border p-3">
              <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                Movement Considerations
              </p>
              <p className="text-aurel-ink mt-1 leading-relaxed">
                {member.injuries}
              </p>
            </div>
            <div className="rounded-xl bg-aurel-bg border border-aurel-border p-3">
              <p className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                Dietary Preferences &amp; Allergies
              </p>
              <p className="text-aurel-ink mt-1 leading-relaxed">
                {member.dietaryRestrictions}
              </p>
            </div>
          </div>
        </article>

        {/* CARD 5: ACCOUNT TIMEZONE, APPEARANCE & PREFERENCES */}
        <article className="lg:col-span-2 aurel-card aurel-card-hover rounded-editorial p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Settings className="w-4 h-4 text-aurel-gold" />
              <span className="text-[11px] uppercase tracking-editorial text-aurel-gold">
                05 · Preferences, Timezone &amp; Appearance
              </span>
            </div>
            <button
              type="button"
              onClick={() => openEdit(5)}
              className="text-xs text-aurel-muted hover:text-aurel-gold inline-flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-aurel-bg border border-aurel-border p-3.5 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                  Account Timezone
                </p>
                <p className="text-aurel-ink font-medium mt-0.5 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-aurel-gold" />
                  <span>{effectiveTimezone}</span>
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-aurel-bg border border-aurel-border p-3.5 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                  Units &amp; Notifications
                </p>
                <p className="text-aurel-ink font-medium mt-0.5">
                  {member.weightUnit.toUpperCase()} ·{' '}
                  {member.notifications ? 'Alerts Active' : 'Muted'}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-aurel-bg border border-aurel-border p-3.5 flex items-center justify-between gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                  Appearance
                </p>
                <p className="text-aurel-ink font-medium mt-0.5">
                  {theme === 'espresso' ? 'Dark Espresso' : 'Light Sandstone'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Toggle appearance theme"
                onClick={() =>
                  setTheme(theme === 'espresso' ? 'sandstone' : 'espresso')
                }
                className="p-2 rounded-lg bg-aurel-surface border border-aurel-border text-aurel-gold hover:border-aurel-gold/60 transition-colors"
              >
                {theme === 'espresso' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </article>
      </div>

      {/* EDIT MODAL */}
      {editingCard !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Dossier Section"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-editorial bg-aurel-surface border border-aurel-border p-6 space-y-4 shadow-aurel-card">
            <div className="flex items-center justify-between border-b border-aurel-border pb-3">
              <h3 className="font-serif text-xl text-aurel-ink">
                Update Dossier
              </h3>
              <button
                type="button"
                aria-label="Cancel edit"
                onClick={() => setEditingCard(null)}
                className="p-1.5 rounded-lg bg-aurel-elevated text-aurel-muted hover:text-aurel-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingCard === 1 && (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-aurel-muted uppercase tracking-editorial text-[10px]">
                    Full Name
                  </span>
                  <input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink focus:outline-none focus:border-aurel-gold"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-aurel-muted uppercase tracking-editorial text-[10px]">
                    Primary Objective
                  </span>
                  <input
                    value={draft.goal}
                    onChange={(e) => setDraft({ ...draft, goal: e.target.value })}
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink focus:outline-none focus:border-aurel-gold"
                  />
                </label>
              </div>
            )}

            {editingCard === 2 && (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-aurel-muted text-[10px] uppercase">Height (cm)</span>
                  <input
                    type="number"
                    value={draft.height}
                    onChange={(e) =>
                      setDraft({ ...draft, height: Number(e.target.value) })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink tabular-figures"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-aurel-muted text-[10px] uppercase">Weight</span>
                  <input
                    type="number"
                    step="0.1"
                    value={draft.weight}
                    onChange={(e) =>
                      setDraft({ ...draft, weight: Number(e.target.value) })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink tabular-figures"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-aurel-muted text-[10px] uppercase">Body Fat %</span>
                  <input
                    type="number"
                    step="0.1"
                    value={draft.bodyFat}
                    onChange={(e) =>
                      setDraft({ ...draft, bodyFat: Number(e.target.value) })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink tabular-figures"
                  />
                </label>
              </div>
            )}

            {editingCard === 3 && (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-aurel-muted text-[10px] uppercase">BMR</span>
                  <input
                    type="number"
                    value={draft.bmr}
                    onChange={(e) =>
                      setDraft({ ...draft, bmr: Number(e.target.value) })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink tabular-figures"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-aurel-muted text-[10px] uppercase">TDEE</span>
                  <input
                    type="number"
                    value={draft.tdee}
                    onChange={(e) =>
                      setDraft({ ...draft, tdee: Number(e.target.value) })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink tabular-figures"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-aurel-muted text-[10px] uppercase">Resting HR</span>
                  <input
                    type="number"
                    value={draft.restingHeartRate}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        restingHeartRate: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink tabular-figures"
                  />
                </label>
              </div>
            )}

            {editingCard === 4 && (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-aurel-muted uppercase tracking-editorial text-[10px]">
                    Movement Considerations
                  </span>
                  <textarea
                    rows={2}
                    value={draft.injuries}
                    onChange={(e) =>
                      setDraft({ ...draft, injuries: e.target.value })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-aurel-muted uppercase tracking-editorial text-[10px]">
                    Dietary Preferences &amp; Allergies
                  </span>
                  <textarea
                    rows={2}
                    value={draft.dietaryRestrictions}
                    onChange={(e) =>
                      setDraft({ ...draft, dietaryRestrictions: e.target.value })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink"
                  />
                </label>
              </div>
            )}

            {editingCard === 5 && (
              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="text-aurel-muted uppercase tracking-editorial text-[10px]">
                    Account Timezone
                  </span>
                  <select
                    value={draft.timezone}
                    onChange={(e) =>
                      setDraft({ ...draft, timezone: e.target.value })
                    }
                    className="w-full rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2 text-aurel-ink"
                  >
                    {TIMEZONE_OPTIONS.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center justify-between rounded-lg bg-aurel-bg border border-aurel-border px-3 py-2.5">
                  <span className="text-aurel-ink">Weight Unit</span>
                  <div className="flex gap-1.5">
                    {(['kg', 'lbs'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setDraft({ ...draft, weightUnit: u })}
                        className={`px-2.5 py-1 rounded text-[11px] uppercase ${
                          draft.weightUnit === u
                            ? 'bg-aurel-gold text-aurel-espresso font-semibold'
                            : 'text-aurel-muted'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingCard(null)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                className="flex-1 gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Save Changes</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* THE BODY LEDGER ARCHIVE SECTION */}
      <section
        data-testid="body-ledger-archive"
        className="aurel-card rounded-editorial p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
              Monthly Private Record · +150 PC
            </p>
            <h2 className="font-serif text-xl text-aurel-ink mt-0.5">
              The Body Ledger Archive
            </h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowBodyLedgerModal(true)}
            className="gap-1.5 self-start sm:self-auto"
          >
            <Camera className="w-3.5 h-3.5 text-aurel-gold" />
            <span>Record Check-In</span>
          </Button>
        </div>

        {bodyCheckins.length === 0 ? (
          <p className="text-xs text-aurel-muted">
            No Body Ledger check-ins recorded yet. Record your monthly check-in to earn +150 PC once per calendar month.
          </p>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-testid="body-checkins-list">
            {bodyCheckins.slice(0, 6).map((c) => (
              <li
                key={c.id}
                data-testid="body-checkin-row"
                className="rounded-xl border border-aurel-border bg-aurel-bg p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-base text-aurel-ink tabular-figures">
                    {Number(c.scale_weight_kg).toFixed(1)} kg
                  </span>
                  {c.estimated_bodyfat !== null && (
                    <span className="text-xs text-aurel-gold tabular-figures">
                      {Number(c.estimated_bodyfat).toFixed(1)}% BF
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-aurel-muted tabular-figures">
                  {c.created_at ? new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}
                  {c.photo_front_url || c.photo_side_url ? ' · Private Vault Photos' : ''}
                </p>
                {c.ai_analysis && (
                  <p className="text-xs text-aurel-muted/90 line-clamp-2 pt-0.5">
                    {c.ai_analysis}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <BodyLedgerModal
        open={showBodyLedgerModal}
        onOpenChange={setShowBodyLedgerModal}
        userId={userId}
        defaultWeightKg={effectiveWeight}
      />
    </div>
  );
};
