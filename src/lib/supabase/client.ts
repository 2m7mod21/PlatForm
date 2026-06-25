import { createBrowserClient } from "@supabase/ssr";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

let dummyClient: any = null;

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  if (!url || !key) {
    if (typeof window !== "undefined") {
      console.error("خطأ: مفاتيح Supabase مفقودة! تأكد من وجود ملف .env.local");
    }
    
    if (!dummyClient) {
      dummyClient = {
        auth: {
          getSession: async () => ({ data: { session: null }, error: null }),
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
          getUser: async () => ({ data: { user: null }, error: null }),
          signOut: async () => ({ error: null }),
          signInWithPassword: async () => ({ data: null, error: new Error("Missing keys") }),
        },
        from: () => ({
           select: () => ({ eq: () => ({ single: async () => ({ data: null, error: null }) }) })
        }),
        channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
        removeChannel: () => {}
      };
    }
    return dummyClient;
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
