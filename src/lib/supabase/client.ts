import { createBrowserClient } from "@supabase/ssr";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!url || !key) {
    if (typeof window !== "undefined") {
      console.error("Supabase environment variables are missing!");
    }
    return {} as ReturnType<typeof createBrowserClient>;
  }

  // استخدام Singleton pattern لمنع إنشاء أكثر من عميل في الصفحة الواحدة
  if (browserClient) {
    return browserClient;
  }
  
  browserClient = createBrowserClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    },
    global: {
      headers: { 'x-application-name': 'manasa-high-performance' },
    }
  });

  return browserClient;
}
