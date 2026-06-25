import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Public, cookie-less Supabase client for Server Components / ISR pages.
 * Using the SSR client (`@supabase/ssr` + `cookies()`) forces routes to be dynamic.
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  return createSupabaseClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      // Ensure Server Components never carry browser-only headers/state.
      headers: {},
    },
  });
}

