"use server";

import { revalidatePath } from "next/cache";
import { redis, buildCacheKey } from "@/lib/redis";
import { getAdminUser, verifyAdmin } from "@/lib/auth/verify-admin";
import { createClient } from "@/lib/supabase/server";

// ─────────────────────────────────────────────
// Public Courses Page (admin-invalidated)
// ─────────────────────────────────────────────

/**
 * Clears the public /courses page Redis cache and ISR cache.
 * Call this when an admin adds or deletes a course.
 */
export async function revalidateCoursesAction(courseId?: string) {
  try {
    await verifyAdmin();
    revalidatePath("/courses");
    revalidatePath("/");
    
    if (courseId) {
       revalidatePath(`/courses/${courseId}`);
       revalidatePath(`/courses/${courseId}/learn`);
       await invalidateCourseLearnCacheGlobal(courseId);
    }

    if (redis) {
      const cacheKey = buildCacheKey("public", "courses", "initial");
      await redis.del(cacheKey);
    }

    console.log("🗑️ Courses cache purged from Redis and ISR");
    return { success: true };
  } catch (error) {
    console.error("Revalidation error:", error);
    return { success: false };
  }
}

/**
 * Clears Course Learn cache for ALL students for a specific course.
 * Call this when an admin edits course content (videos, names, etc).
 */
export async function invalidateCourseLearnCacheGlobal(courseId: string) {
  if (!redis || !courseId) return { success: false };
  try {
    await verifyAdmin();
    // Key pattern: student:<userId>:course_learn:<courseId>
    // We want to match all users for THIS specific course
    const pattern = buildCacheKey("student", "*", `course_learn:${courseId}`);
    let cursor = 0;
    let deletedCount = 0;

    do {
      const [nextCursor, keys] = await redis.scan(cursor, {
        match: pattern,
        count: 500,
      });
      cursor = Number(nextCursor);

      if (keys.length > 0) {
        await Promise.all(keys.map((key: string) => redis!.del(key)));
        deletedCount += keys.length;
      }
    } while (cursor !== 0);

    revalidatePath(`/courses/${courseId}/learn`);
    console.log(`🗑️ Global Course Learn cache cleared for course: ${courseId} (${deletedCount} students)`);
    return { success: true, deletedCount };
  } catch (error) {
    console.error("Global Course Learn invalidation error:", error);
    return { success: false };
  }
}

// ─────────────────────────────────────────────
// Bookstore Page (admin-invalidated)
// ─────────────────────────────────────────────

/**
 * Clears the public /bookstore page Redis cache and ISR cache.
 * Call this when an admin adds, edits, or deletes a book.
 */
export async function revalidateBookstoreAction() {
  try {
    await verifyAdmin();
    revalidatePath("/bookstore");
    revalidatePath("/");

    if (redis) {
      const cacheKey = buildCacheKey("public", "bookstore", "initial");
      await redis.del(cacheKey);
    }

    console.log("🗑️ Bookstore cache purged from Redis and ISR");
    return { success: true };
  } catch (error) {
    console.error("Bookstore revalidation error:", error);
    return { success: false };
  }
}

// ─────────────────────────────────────────────
// My Courses Page (per-student private cache)
// ─────────────────────────────────────────────

/**
 * Clears the private My Courses Redis cache for a specific student.
 * Call this when a student purchases/enrolls in a course.
 */
export async function invalidateMyCoursesCache(userId: string) {
  if (!redis || !userId) return { success: false };
  try {
    // A student may clear only their own cache; admins may clear anyone's.
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { success: false };
    if (user.id !== userId && !(await getAdminUser())) {
      return { success: false };
    }
    const cacheKey = buildCacheKey("student", userId, "my-courses");
    await redis.del(cacheKey);
    revalidatePath("/my-courses");
    console.log(`🗑️ My Courses cache cleared for student: ${userId}`);
    return { success: true };
  } catch (error) {
    console.error("My Courses invalidation error:", error);
    return { success: false };
  }
}

/**
 * Clears My Courses cache for ALL students using a pattern scan.
 * Call this when an admin adds or deletes a course globally.
 */
export async function invalidateAllMyCoursesCaches() {
  if (!redis) return { success: false };
  try {
    await verifyAdmin();
    // Use SCAN to find all keys matching the pattern
    const pattern = buildCacheKey("student", "*", "my-courses");
    let cursor = 0;
    let deletedCount = 0;

    do {
      const [nextCursor, keys] = await redis.scan(cursor, {
        match: pattern,
        count: 500,
      });
      cursor = Number(nextCursor);

      if (keys.length > 0) {
        await Promise.all(keys.map((key: string) => redis!.del(key)));
        deletedCount += keys.length;
      }
    } while (cursor !== 0);

    revalidatePath("/my-courses");
    console.log(`🗑️ Cleared My Courses cache for ${deletedCount} students`);
    return { success: true, deletedCount };
  } catch (error) {
    console.error("Global My Courses invalidation error:", error);
    return { success: false };
  }
}
