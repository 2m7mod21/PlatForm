import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Admin Supabase client with service role key.
 * This bypasses RLS and should ONLY be used:
 *  - In API routes (webhooks, cron jobs)
 *  - For admin-level operations (not user-facing)
 *  - NEVER on the client side
 */
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
