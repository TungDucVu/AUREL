'use server';

import { randomUUID } from 'crypto';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const bodyCheckinSchema = z.object({
  scale_weight_kg: z.number().min(30, 'Weight must be at least 30 kg').max(300, 'Weight must be 300 kg or less'),
  estimated_bodyfat: z.number().min(3).max(65).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export interface BodyCheckinActionResult {
  ok: boolean;
  error?: string;
  checkinId?: string;
  awardedPc: number;
  wasDuplicate: boolean;
}

export async function recordBodyLedgerCheckinAction(
  formData: FormData
): Promise<BodyCheckinActionResult> {
  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      error: 'Authentication required.',
      awardedPc: 0,
      wasDuplicate: false,
    };
  }

  const rawWeight = Number(formData.get('scale_weight_kg'));
  const rawBodyfatVal = formData.get('estimated_bodyfat');
  const rawBodyfat =
    rawBodyfatVal !== null && String(rawBodyfatVal).trim() !== ''
      ? Number(rawBodyfatVal)
      : null;
  const rawNotesVal = formData.get('notes');
  const rawNotes =
    rawNotesVal !== null && String(rawNotesVal).trim() !== ''
      ? String(rawNotesVal).trim()
      : null;

  const parsed = bodyCheckinSchema.safeParse({
    scale_weight_kg: rawWeight,
    estimated_bodyfat: rawBodyfat,
    notes: rawNotes,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid Body Ledger measurements.',
      awardedPc: 0,
      wasDuplicate: false,
    };
  }

  const frontFile = formData.get('photo_front');
  const sideFile = formData.get('photo_side');
  const checkinId = randomUUID();
  const uploadedPaths: string[] = [];
  let photoFrontPath: string | null = null;
  let photoSidePath: string | null = null;

  // Step 1: Validate & upload optional private photos to owner-scoped body-vault/{user_id}/...
  const filesToUpload: { key: 'front' | 'side'; file: File }[] = [];
  if (frontFile instanceof File && frontFile.size > 0) {
    filesToUpload.push({ key: 'front', file: frontFile });
  }
  if (sideFile instanceof File && sideFile.size > 0) {
    filesToUpload.push({ key: 'side', file: sideFile });
  }

  for (const item of filesToUpload) {
    const ext = ALLOWED_MIME_EXT[item.file.type];
    if (!ext) {
      return {
        ok: false,
        error: 'Photos must be JPEG, PNG, or WebP images.',
        awardedPc: 0,
        wasDuplicate: false,
      };
    }
    if (item.file.size > MAX_PHOTO_BYTES) {
      return {
        ok: false,
        error: 'Each photo must be 5 MB or smaller.',
        awardedPc: 0,
        wasDuplicate: false,
      };
    }

    const storagePath = `${user.id}/${checkinId}_${item.key}.${ext}`;
    const arrayBuf = await item.file.arrayBuffer();
    const { error: uploadErr } = await supabase.storage
      .from('body-vault')
      .upload(storagePath, arrayBuf, {
        contentType: item.file.type,
        upsert: false,
      });

    if (uploadErr) {
      // Best-effort cleanup of any earlier uploaded file in this request
      if (uploadedPaths.length > 0) {
        await supabase.storage.from('body-vault').remove(uploadedPaths);
      }
      return {
        ok: false,
        error: 'Unable to upload private Body Vault photo. Please retry.',
        awardedPc: 0,
        wasDuplicate: false,
      };
    }

    uploadedPaths.push(storagePath);
    if (item.key === 'front') photoFrontPath = storagePath;
    if (item.key === 'side') photoSidePath = storagePath;
  }

  // Step 2: Insert body_checkins row via authenticated RLS client (with best-effort Storage rollback)
  const { error: insertErr } = await supabase.from('body_checkins').insert({
    id: checkinId,
    user_id: user.id,
    scale_weight_kg: parsed.data.scale_weight_kg,
    estimated_bodyfat: parsed.data.estimated_bodyfat ?? null,
    photo_front_url: photoFrontPath,
    photo_side_url: photoSidePath,
    ai_analysis: parsed.data.notes ?? null,
  });

  if (insertErr) {
    if (uploadedPaths.length > 0) {
      const { error: cleanupErr } = await supabase.storage
        .from('body-vault')
        .remove(uploadedPaths);
      if (cleanupErr) {
        console.error('[recordBodyLedgerCheckinAction] Storage rollback failed:', cleanupErr);
      }
    }
    return {
      ok: false,
      error: insertErr.message || 'Unable to record Body Ledger check-in. Please retry.',
      awardedPc: 0,
      wasDuplicate: false,
    };
  }

  // Step 3: Concurrency-safe monthly +150 PC issuance (p_reference_id = NULL, backed by Migration 0006)
  const admin = createAdminClient();
  const { data: rpcData, error: rpcError } = await admin.rpc(
    'rpc_issue_prestige_credits',
    {
      p_user_id: user.id,
      p_amount: 150,
      p_source_type: 'body_ledger',
      p_reference_id: null,
      p_description: 'The Body Ledger Monthly Check-in',
    }
  );

  if (rpcError) {
    if (
      rpcError.code === 'P0001' &&
      rpcError.message?.includes('reward_period_already_settled')
    ) {
      return {
        ok: true,
        checkinId,
        awardedPc: 0,
        wasDuplicate: true,
      };
    }
    console.error('[recordBodyLedgerCheckinAction] Credit issuance failed:', rpcError);
    return {
      ok: false,
      error: 'Check-in saved, but Prestige Credit settlement failed. Please retry.',
      checkinId,
      awardedPc: 0,
      wasDuplicate: false,
    };
  }

  const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
  const wasDuplicate = Boolean(row?.was_duplicate);
  const awardedPc = wasDuplicate ? 0 : Number(row?.amount_pc ?? 150);

  return {
    ok: true,
    checkinId,
    awardedPc,
    wasDuplicate,
  };
}
