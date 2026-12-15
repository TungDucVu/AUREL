'use client';

import React, { useState, useEffect } from 'react';
import { Camera, X, Upload, Check, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface CameraUploadModalProps {
  isOpen: boolean;
  initialMode?: 'meal' | 'body';
  onClose: () => void;
  onConfirmMeal: (meal: {
    name: string;
    calories: number;
    protein: number;
    carb: number;
    fat: number;
  }) => void;
}

export const CameraUploadModal: React.FC<CameraUploadModalProps> = ({
  isOpen,
  initialMode = 'meal',
  onClose,
  onConfirmMeal,
}) => {
  const [mode, setMode] = useState<'meal' | 'body'>(initialMode);
  const [photoSnapped, setPhotoSnapped] = useState<boolean>(false);
  const [scanning, setScanning] = useState<boolean>(false);

  useEffect(() => {
    setMode(initialMode);
    setPhotoSnapped(false);
  }, [initialMode, isOpen]);

  if (!isOpen) return null;

  const handleSimulateSnap = async () => {
    setScanning(true);
    await new Promise((r) => setTimeout(r, 600));
    setScanning(false);
    setPhotoSnapped(true);
  };

  const handleConfirm = () => {
    if (mode === 'meal') {
      onConfirmMeal({
        name: 'Roasted Chicken & Seasonal Vegetables',
        calories: 540,
        protein: 42,
        carb: 60,
        fat: 14,
      });
    }
    setPhotoSnapped(false);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'meal' ? 'Dining Concierge' : 'The Body Ledger'}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4"
    >
      <div className="w-full max-w-md bg-aurel-surface border border-aurel-border rounded-t-3xl sm:rounded-editorial p-6 shadow-aurel-card flex flex-col max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-aurel-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-aurel-elevated border border-aurel-border text-aurel-gold flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif text-lg text-aurel-ink leading-tight">
                {mode === 'meal' ? 'Dining Concierge' : 'The Body Ledger'}
              </h3>
              <p className="text-[10px] uppercase tracking-editorial text-aurel-muted">
                Capture Preview
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close modal"
            onClick={() => {
              setPhotoSnapped(false);
              onClose();
            }}
            className="p-1.5 rounded-lg bg-aurel-elevated text-aurel-muted hover:text-aurel-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('meal');
              setPhotoSnapped(false);
            }}
            className={`py-2.5 rounded-xl text-xs uppercase tracking-editorial transition border ${
              mode === 'meal'
                ? 'bg-aurel-elevated text-aurel-gold border-aurel-gold/40 font-medium'
                : 'bg-aurel-bg/60 text-aurel-muted border-aurel-border'
            }`}
          >
            Dining Concierge
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('body');
              setPhotoSnapped(false);
            }}
            className={`py-2.5 rounded-xl text-xs uppercase tracking-editorial transition border ${
              mode === 'body'
                ? 'bg-aurel-elevated text-aurel-gold border-aurel-gold/40 font-medium'
                : 'bg-aurel-bg/60 text-aurel-muted border-aurel-border'
            }`}
          >
            The Body Ledger
          </button>
        </div>

        {/* Capture Viewport */}
        {!photoSnapped ? (
          <div className="rounded-2xl border border-dashed border-aurel-gold/35 bg-aurel-bg/80 p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-aurel-elevated border border-aurel-border flex items-center justify-center mx-auto text-aurel-gold">
              {scanning ? (
                <div className="w-5 h-5 rounded-full border-2 border-aurel-gold border-t-transparent animate-spin" />
              ) : (
                <ImageIcon className="w-6 h-6" />
              )}
            </div>
            <div>
              <p className="font-serif text-base text-aurel-ink">
                {mode === 'meal'
                  ? 'Photograph your meal'
                  : 'Record a private Body Ledger check-in'}
              </p>
              <p className="text-xs text-aurel-muted mt-1 leading-relaxed">
                {mode === 'meal'
                  ? 'Review estimated calories and macronutrients before recording to The Dining Ledger.'
                  : 'Private check-ins are stored securely in The Dossier.'}
              </p>
            </div>
            <Button
              type="button"
              onClick={handleSimulateSnap}
              disabled={scanning}
              className="w-full gap-2"
            >
              <Upload className="w-4 h-4" />
              <span>{scanning ? 'Analyzing…' : 'Capture Sample Entry'}</span>
            </Button>
          </div>
        ) : (
          <div className="rounded-2xl bg-aurel-bg border border-aurel-gold/30 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-editorial text-aurel-gold">
                {mode === 'meal' ? 'Estimated Breakdown' : 'Check-in Ready'}
              </span>
              <Check className="w-4 h-4 text-aurel-gold" />
            </div>

            {mode === 'meal' ? (
              <>
                <h4 className="font-serif text-lg text-aurel-ink">
                  Roasted Chicken &amp; Seasonal Vegetables
                </h4>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { label: 'Kcal', val: '540' },
                    { label: 'Protein', val: '42g' },
                    { label: 'Carbs', val: '60g' },
                    { label: 'Fat', val: '14g' },
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl bg-aurel-surface border border-aurel-border py-2.5"
                    >
                      <p className="font-serif text-base text-aurel-gold tabular-figures">
                        {m.val}
                      </p>
                      <p className="text-[10px] text-aurel-muted uppercase tracking-wide">
                        {m.label}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-aurel-muted leading-relaxed">
                Your private check-in photograph is prepared for The Body Ledger archive.
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPhotoSnapped(false)}
                className="flex-1"
              >
                Retake
              </Button>
              <Button type="button" onClick={handleConfirm} className="flex-1">
                {mode === 'meal' ? 'Record to Ledger' : 'Save Check-in'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
