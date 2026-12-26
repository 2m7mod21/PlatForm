"use server";

import { createClient } from "@/lib/supabase/server";
import { redis, buildCacheKey } from "@/lib/redis";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { assertSelfOrAdmin } from "@/lib/auth/verify-admin";

export type ProgressPayload = {
  activityData: number[]; // Weekly minutes buckets
  progressData: any[];     // Per course progress
  globalStats: {
    totalProgress: number;
    totalMins: number;
    streak: number;
    certificates: number;
    completedItems: number;
    totalItems: number;
    avgQuizScore: number;
    totalVideosWatched: number;
    experience: number; // New: actual XP based on quiz performance
    lastWatched?: {
      courseId?: string;
      courseTitle: string;
      lessonTitle: string;
      at: string;
    };
    quizStats: {
      highest: number;
      lowest: number;
      total: number;
    };
    performanceTrend: number[]; // Last 10 quiz scores
  };
  recentActivity: {
    type: 'lesson' | 'quiz' | 'login';
    title: string;
    at: string;
    courseTitle?: string;
  }[];
  fetchedAt: number;
};

export async function buildProgressKey(userId: string) {
  return buildCacheKey("student", userId, "progress_data_v3");
}

export async function getProgressDataAction(): Promise<ProgressPayload | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = await buildProgressKey(user.id);

  if (redis) {
    try {
      const cached = await redis.get<ProgressPayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] Progress cache HIT for student: ${user.id}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] Progress read error:", err);
    }
  }

  console.log(`📡 [Supabase] Progress cache MISS for student: ${user.id}. Fetching...`);

  // 1. Fetch sessions & activity
  const [
    { data: sessions },
    { data: videoViews },
    { data: enrollmentsRes },
    { data: realProgressRes },
    { data: quizAttemptsRes },
    { data: recentLessons },
    { data: certsRes }
  ] = await Promise.all([
    supabase.from('student_sessions').select('created_at, duration_minutes').eq('student_id', user.id).order('created_at', { ascending: false }),
    supabase.from('video_views').select('created_at, content_id, content:lesson_contents(title, lesson:lessons(course_id, title, course:courses(title)))').eq('student_id', user.id).order('created_at', { ascending: false }),
    supabase.from('enrollments').select('course_id, progress_percent, course:courses(title, subject, thumbnail_url)').eq('student_id', user.id),
    supabase.from('student_course_progress').select('course_id, completed_contents, total_contents').eq('student_id', user.id),
    supabase.from('quiz_attempts').select('total_score, status, submitted_at, quiz:quizzes(title, max_score)').eq('student_id', user.id).eq('status', 'submitted').order('submitted_at', { ascending: false }),
    supabase.from('lesson_progress').select('completed_at, content:lesson_contents(title, lesson:lessons(course:courses(title)))').eq('student_id', user.id).order('completed_at', { ascending: false }).limit(5),
    supabase.from('certificates').select('id').eq('student_id', user.id)
  ]);

  const totalMins = sessions?.reduce((acc: number, curr: any) => acc + (curr.duration_minutes || 0), 0) || 0;

  // Streak & Activity Chart
  let streakCount = 0;
  const activityBuckets = Array(7).fill(0);
  if (sessions && sessions.length > 0) {
    const activeDays = Array.from(new Set(sessions.map((s: any) =>
      new Date(s.created_at || s.started_at || "").toDateString()
    ))).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (activeDays[0] === today || activeDays[0] === yesterday) {
      streakCount = 1;
      for (let i = 1; i < activeDays.length; i++) {
        const prev = new Date(activeDays[i - 1]);
        const curr = new Date(activeDays[i]);
        if ((prev.getTime() - curr.getTime()) / 86400000 <= 1.1) streakCount++;
        else break;
      }
    }

    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - (6 - i));
      const dateStr = d.toDateString();
      const dayMins = sessions.filter((s: any) => new Date(s.created_at || s.started_at || "").toDateString() === dateStr)
        .reduce((acc: number, curr: any) => acc + (curr.duration_minutes || 0), 0) || 0;
      activityBuckets[i] = Math.min(100, (dayMins / 120) * 100);
    }
  }

  // Course Progress Mapping
  const enrollments = enrollmentsRes || [];
  const realProgress = realProgressRes || [];
  let totalC = 0, totalP = 0;
  const coursesList = enrollments.map((e: any) => {
    const stats = realProgress.find((p: any) => p.course_id === e.course_id);
    const c = stats?.completed_contents || 0;
    const t = stats?.total_contents || 0;
    totalC += c; totalP += t;
    return { ...e, completed: c, total: t, percent: t > 0 ? Math.round((c / t) * 100) : 0 };
  });

  // Quiz Stats & Experience (XP)
  const quizAttempts = quizAttemptsRes || [];
  const scores = quizAttempts.map((a: any) => {
    const max = a.quiz?.max_score || 100;
    return (a.total_score / max) * 100;
  });
  const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
  const performanceTrend = scores.slice(0, 10).reverse();

  // Experience calculation: 10XP per completed content + 5XP per % score on quizes
  const xpFromContent = totalC * 20;
  const xpFromQuizzes = quizAttempts.reduce((acc, q) => acc + (q.total_score || 0), 0) * 5;
  const experience = xpFromContent + Math.round(xpFromQuizzes);

  // Recent Activity Merge
  const activityTimeline: any[] = [];
  (recentLessons || []).forEach((l: any) => {
    activityTimeline.push({
      type: 'lesson',
      title: l.content?.title || "درس",
      at: l.completed_at,
      courseTitle: l.content?.lesson?.course?.title
    });
  });
  quizAttempts.slice(0, 5).forEach((q: any) => {
    activityTimeline.push({
      type: 'quiz',
      title: q.quiz?.title || "اختبار",
      at: q.submitted_at
    });
  });
  activityTimeline.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const lastWatched = videoViews?.[0];

  const payload: ProgressPayload = {
    activityData: activityBuckets,
    progressData: coursesList,
    globalStats: {
      totalProgress: totalP > 0 ? Math.round((totalC / totalP) * 100) : 0,
      totalMins,
      streak: streakCount,
      certificates: certsRes?.length || 0,
      completedItems: totalC,
      totalItems: totalP,
      avgQuizScore: avgScore,
      experience,
      totalVideosWatched: videoViews?.length || 0,
      lastWatched: lastWatched ? {
        courseId: (lastWatched.content as any)?.lesson?.course_id,
        courseTitle: (lastWatched.content as any)?.lesson?.course?.title || "...",
        lessonTitle: (lastWatched.content as any)?.title || "...", // Fixed: use content title
        at: lastWatched.created_at
      } : undefined,
      quizStats: {
        highest: scores.length > 0 ? Math.max(...scores) : 0,
        lowest: scores.length > 0 ? Math.min(...scores) : 0,
        total: quizAttempts.length
      },
      performanceTrend
    },
    recentActivity: activityTimeline.slice(0, 8),
    fetchedAt: Date.now()
  };

  if (redis) {
    try {
      await redis.set(cacheKey, payload, { ex: 3600 });
    } catch (err) {
      console.error("[Redis] Progress write error:", err);
    }
  }

  return payload;
}

export async function invalidateProgressCache(userId: string) {
  await assertSelfOrAdmin(userId);
  if (!redis) return;
  try {
    const cacheKey = await buildProgressKey(userId);
    await redis.del(cacheKey);
    revalidatePath("/progress");
  } catch (error) {
    console.error("Progress cache invalidation error:", error);
  }
}

export async function markContentAsCompleted(courseId: string, lessonId: string, contentId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Not authenticated" };

  try {
    // Validate: content really belongs to this lesson/course, and the
    // student is enrolled (or it is a free preview). Otherwise a student
    // could mark any paid content complete and fake progress/certificates.
    const admin = createAdminClient();
    const { data: content } = await admin
      .from("lesson_contents")
      .select("id, lesson_id, is_free_preview, lessons!inner(course_id)")
      .eq("id", contentId)
      .maybeSingle();
    const contentCourseId = (content as any)?.lessons?.course_id;
    if (!content || content.lesson_id !== lessonId || contentCourseId !== courseId) {
      return { success: false, error: "Invalid content" };
    }
    if (!(content as any).is_free_preview) {
      const { data: enrollment } = await admin
        .from("enrollments")
        .select("id")
        .eq("student_id", user.id)
        .eq("course_id", courseId)
        .maybeSingle();
      if (!enrollment) return { success: false, error: "Not enrolled" };
    }

    // Use insert with ignoreDuplicates instead of upsert.
    // The lesson_progress RLS only has INSERT + SELECT policies (no UPDATE policy).
    // When upsert finds an existing row it tries UPDATE, which gets blocked by RLS
    // and causes the "فشل في مزامنة تقدمك" toast on the client.
    // Since re-completing an already-done lesson doesn't change anything meaningful,
    // we simply ignore the duplicate conflict safely.
    const { error } = await admin
      .from("lesson_progress")
      .insert({
        student_id: user.id,
        lesson_id: lessonId,
        content_id: contentId,
        completed_at: new Date().toISOString()
        // course_id intentionally omitted — column does not exist in lesson_progress table
      })
      .select()
      .limit(1);

    // Ignore unique-constraint violations (23505) — record already exists, that's fine.
    if (error && error.code !== "23505") throw error;

    await invalidateProgressCache(user.id);
    const { invalidateDashboardCache } = await import("./dashboard");
    const { invalidateCourseLearnCache } = await import("./course-learn");
    
    await Promise.all([
      invalidateDashboardCache(user.id),
      invalidateCourseLearnCache(user.id, courseId)
    ]);

    return { success: true };
  } catch (err) {
    console.error("markContentAsCompleted error:", err);
    return { success: false, error: "Internal error" };
  }
}
