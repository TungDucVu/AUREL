'use client';

import React from 'react';
import { ProfileTab } from '@/components/ProfileTab';
import { useAurelStore } from '@/lib/store';

export default function DossierPage() {
  const { setShowOnboardingModal, openConciergeModal } = useAurelStore();

  return (
    <ProfileTab
      onReopenOnboarding={() => setShowOnboardingModal(true)}
      onOpenBodyLedger={() => openConciergeModal('body')}
    />
  );
}
