import { createClient } from "@/lib/supabase/server";

export default async function TestPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('platform_settings').select('*');
  const { data: profiles } = await supabase.from('profiles').select('*').limit(5).order('created_at', { ascending: false });
  return (
    <pre dir="ltr" className="p-8">
      {JSON.stringify({ settings: data, profiles }, null, 2)}
    </pre>
  );
}
