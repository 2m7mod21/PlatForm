"use server";

import { createClient } from "@/lib/supabase/server";
import { invalidateMyCoursesCache } from "@/app/actions/cache";

/**
 * Invalidates the student's My Courses Redis cache after a successful purchase.
 * Called from the checkout client component after enrollment is confirmed.
 */
export async function invalidateMyCoursesCacheAfterPurchase() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false };

    await invalidateMyCoursesCache(user.id);
    console.log(`🛒 [Cache] My Courses cache invalidated after purchase for: ${user.id}`);
    return { success: true };
  } catch (err) {
    console.error("[Cache] Failed to invalidate after purchase:", err);
    return { success: false };
  }
}
