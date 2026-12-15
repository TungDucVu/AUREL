'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, Scale, ShieldCheck, AlertCircle, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRecordBodyCheckinMutation } from '@/lib/queries/useBodyLedger';
import { type BodyCheckinActionResult } from '@/app/actions/bodyLedger';
import { formatPC } from '@/lib/queries/useWallet';

interface BodyLedgerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string | null;
  defaultWeightKg?: number;
}

export const BodyLedgerModal: React.FC<BodyLedgerModalProps> = ({
  open,
  onOpenChange,
  userId,
  defaultWeightKg = 70,
}) => {
  const recordMutation = useRecordBodyCheckinMutation(userId);
  const [weightKg, setWeightKg] = useState(String(defaultWeightKg));
  const [bodyfat, setBodyfat] = useState('');
  const [notes, setNotes] = useState('');
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [sideFile, setSideFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BodyCheckinActionResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReceipt(null);

    const fd = new FormData();
    fd.set('scale_weight_kg', weightKg);
    if (bodyfat.trim() !== '') fd.set('estimated_bodyfat', bodyfat.trim());
    if (notes.trim() !== '') fd.set('notes', notes.trim());
    if (frontFile) fd.set('photo_front', frontFile);
    if (sideFile) fd.set('photo_side', sideFile);

    try {
      const res = await recordMutation.mutateAsync(fd);
      setReceipt(res);
      setNotes('');
      setFrontFile(null);
      setSideFile(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to record check-in.'
      );
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          aria-label="The Body Ledger Check-In"
          data-testid="body-ledger-modal"
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-editorial bg-aurel-bg border border-aurel-border shadow-aurel-card p-6 space-y-5 focus:outline-none max-h-[90vh] overflow-y-auto"
        >
          <div className="flex items-start justify-between gap-4 border-b border-aurel-border pb-4">
            <div>
              <p className="text-[10px] uppercase tracking-luxury text-aurel-gold">
                Monthly Private Record · +150 PC
              </p>
              <Dialog.Title className="font-serif text-2xl text-aurel-ink mt-0.5">
                The Body Ledger
              </Dialog.Title>
              <Dialog.Description className="text-xs text-aurel-muted mt-1">
                Record your scale measurement and optional private Body Vault photos. Awards +150 PC once per local calendar month.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Close Body Ledger"
                className="px-2 text-aurel-muted hover:text-aurel-ink"
              >
                <X className="w-4 h-4" />
              </Button>
            </Dialog.Close>
          </div>

          {errorMsg && (
            <div
              role="alert"
              data-testid="body-ledger-error"
              className="rounded-xl border border-red-500/35 bg-red-950/30 px-4 py-3 flex items-center gap-2 text-xs text-red-200"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {receipt && (
            <div
              data-testid="body-ledger-receipt"
              className="rounded-xl border border-aurel-gold/50 bg-aurel-surface p-4 flex items-start gap-3"
            >
              <ShieldCheck className="w-5 h-5 text-aurel-gold shrink-0 mt-0.5" />
              <div>
                <p className="font-serif text-base text-aurel-ink">
                  {receipt.awardedPc > 0
                    ? `+${formatPC(receipt.awardedPc)} PC Credited to The Black Card`
                    : 'Check-In Recorded · Monthly Privilege Already Settled'}
                </p>
                <p className="text-xs text-aurel-muted mt-0.5">
                  Your private Body Ledger archive has been updated.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="body-weight-kg"
                  className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1"
                >
                  Scale Weight (kg)
                </label>
                <input
                  id="body-weight-kg"
                  type="number"
                  step="0.1"
                  min={30}
                  max={300}
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full rounded-lg bg-aurel-surface border border-aurel-border px-3 py-2 text-sm text-aurel-ink tabular-figures focus:outline-none focus:border-aurel-gold"
                />
              </div>

              <div>
                <label
                  htmlFor="body-fat-pct"
                  className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1"
                >
                  Body Fat % (Optional)
                </label>
                <input
                  id="body-fat-pct"
                  type="number"
                  step="0.1"
                  min={3}
                  max={65}
                  value={bodyfat}
                  onChange={(e) => setBodyfat(e.target.value)}
                  placeholder="14.5"
                  className="w-full rounded-lg bg-aurel-surface border border-aurel-border px-3 py-2 text-sm text-aurel-ink tabular-figures focus:outline-none focus:border-aurel-gold"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="body-notes"
                className="block text-[10px] uppercase tracking-editorial text-aurel-muted mb-1"
              >
                Notes (Optional)
              </label>
              <textarea
                id="body-notes"
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Sleep, recovery, or physique observations..."
                className="w-full rounded-lg bg-aurel-surface border border-aurel-border px-3 py-2 text-sm text-aurel-ink focus:outline-none focus:border-aurel-gold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="rounded-xl border border-dashed border-aurel-border bg-aurel-surface/60 p-3 cursor-pointer hover:border-aurel-gold/50 transition-colors block">
                <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-editorial text-aurel-gold">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Front Photo (Private)</span>
                </span>
                <span className="block text-[11px] text-aurel-muted mt-1 truncate">
                  {frontFile ? frontFile.name : 'Optional JPEG/PNG/WebP ≤ 5MB'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setFrontFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>

              <label className="rounded-xl border border-dashed border-aurel-border bg-aurel-surface/60 p-3 cursor-pointer hover:border-aurel-gold/50 transition-colors block">
                <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-editorial text-aurel-gold">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Side Photo (Private)</span>
                </span>
                <span className="block text-[11px] text-aurel-muted mt-1 truncate">
                  {sideFile ? sideFile.name : 'Optional JPEG/PNG/WebP ≤ 5MB'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setSideFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost" size="sm">
                  Close
                </Button>
              </Dialog.Close>
              <Button
                type="submit"
                variant="default"
                disabled={recordMutation.isPending}
                data-testid="submit-body-checkin-btn"
                className="gap-2"
              >
                <Scale className="w-4 h-4" />
                <span>
                  {recordMutation.isPending
                    ? 'Recording...'
                    : 'Record Body Check-In'}
                </span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
