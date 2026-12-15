import 'server-only';

import { createClient } from '@supabase/supabase-js';

/**
 * Privileged Supabase Admin Client (SERVICE_ROLE).
 * STRICT RULE: Never import in client components or use for ordinary member reads/writes.
 * Reserved exclusively for verified Server Actions invoking service_role-only RPCs
 * (rpc_issue_prestige_credits, rpc_erase_account_data) and auth.admin operations.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY server environment variables.'
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
