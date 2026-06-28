"use server";

import { createClient } from "@/lib/supabase/server";
import { redis, buildCacheKey } from "@/lib/redis";
import type { MyCoursesCachePayload } from "@/lib/student-course-types";

// Long TTL: 24 hours in Redis — invalidated explicitly on course add/delete/purchase
const MY_COURSES_REDIS_TTL = 86400;
// SWR threshold: data older than 24 hours triggers background refresh on the client
const MY_COURSES_SWR_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the Redis key for a student's My Courses cache.
 */
function buildMyCoursesKey(userId: string) {
  return buildCacheKey("student", userId, "my-courses");
}

/**
 * Fetches the student's enrolled courses.
 * Strategy: Redis private cache (24h TTL) + explicit invalidation on mutations.
 * The client component applies SWR on top with a 5-minute stale threshold.
 */
export async function getMyCoursesDataAction(): Promise<MyCoursesCachePayload | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = buildMyCoursesKey(user.id);

  // 1. Try Redis cache first
  if (redis) {
    try {
      const cached = await redis.get<MyCoursesCachePayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] My Courses cache HIT for student: ${user.id}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] My Courses read error:", err);
    }
  }

  console.log(`📡 [Supabase] My Courses cache MISS for student: ${user.id}. Fetching...`);

  // 2. Fetch fresh from Supabase in parallel
  const [enrollmentsResult, progressResult] = await Promise.all([
    supabase
      .from("enrollments")
      .select(
        "course_id, progress_percent, enrolled_at, completed_at, course:courses(id, title, grade_level, thumbnail_url)"
      )
      .eq("student_id", user.id)
      .order("enrolled_at", { ascending: false }),
    supabase
      .from("student_course_progress")
      .select("course_id, completed_contents, total_contents")
      .eq("student_id", user.id),
  ]);

  const { data: enrollments, error } = enrollmentsResult;
  if (error) {
    console.error("[Supabase] My Courses fetch error:", error);
    return null;
  }

  // 3. Build progress map
  const progressMap = new Map<string, { completed: number; total: number }>();
  ((progressResult.data as any[] | null) || []).forEach((row) => {
    progressMap.set(row.course_id, {
      completed: row.completed_contents || 0,
      total: row.total_contents || 0,
    });
  });

  // 4. Normalize
  const normalizedCourses = ((enrollments as any[] | null) || []).map((item) => {
    const stats = progressMap.get(item.course_id);
    const total = stats?.total || 0;
    const completed = stats?.completed || 0;
    const calculatedProgress = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      ...item,
      completed_contents: completed,
      total_contents: total,
      progress_percent: calculatedProgress,
    };
  });

  const payload: MyCoursesCachePayload = {
    courses: normalizedCourses,
    fetchedAt: Date.now(),
  };

  // 5. Store in Redis with TTL
  if (redis) {
    try {
      await redis.set(cacheKey, payload, { ex: MY_COURSES_REDIS_TTL });
      console.log(`✅ [Redis] My Courses cached for student: ${user.id}`);
    } catch (err) {
      console.error("[Redis] My Courses write error:", err);
    }
  }

  return payload;
}
