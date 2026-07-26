"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export async function savePlatformSettings(settings: Record<string, any>) {
  const supabase = createAdminClient();

  const updates = Object.entries(settings).map(([key, value]) => ({
    key,
    value: typeof value === 'object' ? JSON.stringify(value) : String(value),
    updated_at: new Date().toISOString()
  }));

  // Sync for the database trigger which checks 'require_approval' instead of 'auto_approve_students'
  if ('auto_approve_students' in settings) {
    updates.push({
      key: 'require_approval',
      value: String(!settings.auto_approve_students),
      updated_at: new Date().toISOString()
    });
  }

  try {
    const { error } = await supabase
      .from('platform_settings')
      .upsert(updates, { onConflict: 'key' });

    if (error) {
      console.error("Supabase Error Saving Platform Settings:", error);
      return { success: false, error: error.message };
    }

    // Write/clear a cookie so the middleware can enforce maintenance mode at the edge
    if ('maintenance_mode' in settings) {
      const cookieStore = await cookies();
      const isOn = settings.maintenance_mode === true || settings.maintenance_mode === 'true';
      if (isOn) {
        cookieStore.set('platform_maintenance', '1', {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
          maxAge: 60 * 60 * 24 * 365, // 1 year
        });
      } else {
        cookieStore.delete('platform_maintenance');
      }
    }

    revalidatePath("/");
    revalidatePath("/admin/settings");
    return { success: true };
  } catch (err) {
    console.error("Unknown Error Saving Platform Settings:", err);
    return { success: false, error: "حدث خطأ غير متوقع" };
  }
}

export async function getPlatformSettings() {
  const supabase = createAdminClient();

  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('*');

    if (error) throw error;

    return { success: true, data };
  } catch (err) {
    console.error("Error Fetching Platform Settings:", err);
    return { success: false, error: "فشل تحميل الإعدادات" };
  }
}
