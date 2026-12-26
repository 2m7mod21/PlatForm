"use server";

import { createClient } from "@/lib/supabase/server";
import { assertSelfOrAdmin, verifyAdmin } from "@/lib/auth/verify-admin";
import { redis, buildCacheKey } from "@/lib/redis";
import { revalidatePath } from "next/cache";

export type CourseLearnPayload = {
  course: any;
  lessons: any[];
  completedContentIds: string[];
  attemptedQuizIds: string[];
  quizAttemptsData: Record<string, any>;
  viewData: Record<string, any>;
  isEnrolled: boolean;
  fetchedAt: number;
};

export async function buildCourseLearnKey(userId: string, courseId: string) {
  return buildCacheKey("student", userId, `course_learn:${courseId}`);
}

export async function getCourseLearnDataAction(courseId: string): Promise<CourseLearnPayload | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = await buildCourseLearnKey(user.id, courseId);

  // 1. Try Redis
  if (redis) {
    try {
      const cached = await redis.get<CourseLearnPayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] Course Learn cache HIT for student: ${user.id}, course: ${courseId}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] Course Learn read error:", err);
    }
  }

  console.log(`📡 [Supabase] Course Learn cache MISS for student: ${user.id}, course: ${courseId}. Fetching...`);

  // 2. Fetch all data in parallel for performance
  const [
    { data: courseData },
    { data: lessonsData },
    { data: enrollment },
    { data: progressData },
  ] = await Promise.all([
    supabase.from("courses").select("*").eq("id", courseId).single(),
    supabase.from("lessons").select(`*, lesson_contents (*)`).eq("course_id", courseId).order("order_index", { ascending: true }),
    supabase.from("enrollments").select("id").eq("student_id", user.id).eq("course_id", courseId).maybeSingle(),
    supabase.from("lesson_progress").select("content_id").eq("student_id", user.id),
  ]);

  if (!courseData || !lessonsData) return null;

  const enrolled = !!enrollment;
  const compSet = new Set<string>((progressData || []).map((p: any) => p.content_id));

  // Quiz attempts
  const allContents = lessonsData.flatMap((l: any) => l.lesson_contents || []);
  const quizIds = allContents
    .filter((c: any) => c.content_type === "quiz" && c.quiz_id)
    .map((c: any) => c.quiz_id as string);
  
  const attemptsMap: Record<string, any> = {};
  const attemptedSet = new Set<string>();

  if (quizIds.length > 0) {
    const { data: attemptsData } = await supabase
      .from("quiz_attempts")
      .select("*")
      .eq("student_id", user.id)
      .in("quiz_id", quizIds);
    
    (attemptsData || []).forEach((a: any) => {
      attemptedSet.add(a.quiz_id);
      attemptsMap[a.quiz_id] = a;
    });
  }

  // Video view counts
  const vdMap: Record<string, any> = {};
  const videoContentIds = allContents.filter((c: any) => c.content_type === "video").map((c: any) => c.id);
  
  if (videoContentIds.length > 0) {
    const { data: viewsData } = await supabase
      .from("video_views")
      .select("content_id")
      .eq("student_id", user.id)
      .in("content_id", videoContentIds);

    const viewCounts: Record<string, number> = {};
    (viewsData || []).forEach((v: any) => {
      viewCounts[v.content_id] = (viewCounts[v.content_id] || 0) + 1;
    });

    allContents
      .filter((c: any) => c.content_type === "video")
      .forEach((c: any) => {
        vdMap[c.id] = {
          views: viewCounts[c.id] || 0,
          max_views: c.max_views ?? null,
          view_limit_enabled: c.view_limit_enabled ?? false,
        };
      });
  }

  // Lock logic
  let pendingMandatoryQuiz = false;
  const sortedLessons = lessonsData.map((l: any) => ({
    ...l,
    lesson_contents: (l.lesson_contents || [])
      .sort((a: any, b: any) => (a.order_index || 0) - (b.order_index || 0))
      .map((c: any) => {
        let isLocked = pendingMandatoryQuiz;
        if (!enrolled && !c.is_free_preview) isLocked = true;
        if (c.is_mandatory && c.content_type === "quiz" && !attemptedSet.has(c.quiz_id)) {
          pendingMandatoryQuiz = true;
        }
        return { ...c, isLocked };
      }),
  }));

  const payload: CourseLearnPayload = {
    course: courseData,
    lessons: sortedLessons,
    completedContentIds: Array.from(compSet),
    attemptedQuizIds: Array.from(attemptedSet),
    quizAttemptsData: attemptsMap,
    viewData: vdMap,
    isEnrolled: enrolled,
    fetchedAt: Date.now(),
  };

  // 3. Save to Redis
  if (redis) {
    try {
      await redis.set(cacheKey, payload, { ex: 3600 }); // Cache for 1 hour
    } catch (err) {
      console.error("[Redis] Course Learn write error:", err);
    }
  }

  return payload;
}

export async function invalidateCourseLearnCache(userId: string, courseId: string) {
  await assertSelfOrAdmin(userId);
  if (!redis) return;
  try {
    const cacheKey = await buildCourseLearnKey(userId, courseId);
    await redis.del(cacheKey);
    console.log(`🗑️ Invalidated Course Learn cache for student: ${userId}, course: ${courseId}`);
    revalidatePath(`/courses/${courseId}/learn`);
  } catch (error) {
    console.error("Course Learn cache invalidation error:", error);
  }
}
