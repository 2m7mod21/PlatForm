"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { verifyAdmin } from "@/lib/auth/verify-admin";

// Only these keys may be written/read through this action. Anything else is
// dropped, so a caller cannot invent settings (e.g. payment numbers) at will.
const ALLOWED_SETTING_KEYS = new Set([
  "platform_name",
  "platform_description",
  "maintenance_mode",
  "auto_approve_students",
  "require_approval",
  "support_whatsapp",
  "support_phone",
  "support_facebook",
  "announcement_text",
  "announcement_active",
  "primary_theme_color",
  "support_system_active",
]);

export async function savePlatformSettings(settings: Record<string, any>) {
  try {
    await verifyAdmin();
  } catch {
    return { success: false, error: "Unauthorized: Admin access required" };
  }

  const allowedSettings = Object.fromEntries(
    Object.entries(settings).filter(([key]) => ALLOWED_SETTING_KEYS.has(key))
  );
  if (Object.keys(allowedSettings).length === 0) {
    return { success: false, error: "No valid settings" };
  }

  const supabase = createAdminClient();

  const updates = Object.entries(allowedSettings).map(([key, value]) => ({
    key,
    value: typeof value === 'object' ? JSON.stringify(value) : String(value),
    updated_at: new Date().toISOString()
  }));

  // Sync for the database trigger which checks 'require_approval' instead of 'auto_approve_students'
  if ('auto_approve_students' in allowedSettings) {
    updates.push({
      key: 'require_approval',
      value: String(!allowedSettings.auto_approve_students),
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
    if ('maintenance_mode' in allowedSettings) {
      const cookieStore = await cookies();
      const isOn = allowedSettings.maintenance_mode === true || allowedSettings.maintenance_mode === 'true';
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

    return { success: true, data: (data || []).filter((row: any) => ALLOWED_SETTING_KEYS.has(row.key)) };
  } catch (err) {
    console.error("Error Fetching Platform Settings:", err);
    return { success: false, error: "فشل تحميل الإعدادات" };
  }
}
