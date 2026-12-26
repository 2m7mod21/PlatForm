"use server";

import { createClient } from "@/lib/supabase/server";
import { assertSelfOrAdmin, verifyAdmin } from "@/lib/auth/verify-admin";
import { redis, buildCacheKey } from "@/lib/redis";
import { revalidatePath } from "next/cache";

export type QuizItem = {
  id: string;
  title_ar: string | null;
  title: string | null;
  duration_minutes: number;
  max_score: number;
  passing_score: number;
  status: "draft" | "published";
  course_id: string | null;
  questionsCount: number;
  attempt?: {
    id: string;
    total_score: number;
    max_score: number;
    percentage: number;
    is_passing: boolean;
  } | null;
};

export type QuizzesPayload = {
  quizzes: QuizItem[];
  fetchedAt: number;
};

export async function getGlobalQuizzesVersion() {
  if (!redis) return "1";
  const v = await redis.get<string>("global:quizzes:version");
  return v || "1";
}

export async function invalidateGlobalQuizzesCache() {
  await verifyAdmin();
  if (!redis) return;
  const current = await getGlobalQuizzesVersion();
  const next = (parseInt(current) + 1).toString();
  await redis.set("global:quizzes:version", next);
  console.log(`🌐 Global Quizzes Version updated to: ${next}`);
  revalidatePath("/quizzes");
}

export async function buildQuizzesKey(userId: string) {
  const version = await getGlobalQuizzesVersion();
  return buildCacheKey("student", userId, `quizzes_data_v${version}`);
}

export async function getQuizzesDataAction(): Promise<QuizzesPayload | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = await buildQuizzesKey(user.id);

  if (redis) {
    try {
      const cached = await redis.get<QuizzesPayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] Quizzes cache HIT for student: ${user.id}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] Quizzes read error:", err);
    }
  }

  console.log(`📡 [Supabase] Quizzes cache MISS for student: ${user.id}. Fetching...`);

  const { data: profile } = await supabase.from('profiles').select('id, role, grade_level').eq('id', user.id).single();

  if (!profile) return null;

  // 1. Fetch published quizzes
  let query = supabase
    .from("quizzes")
    .select("id, title_ar, title, duration_minutes, max_score, passing_score, status, course_id, grade_level")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (profile.role === "student" && profile.grade_level) {
    query = query.or(`grade_level.is.null,grade_level.eq.${profile.grade_level}`);
  } else if (profile.role === "student") {
    query = query.is("grade_level", null);
  }

  const { data: qData } = await query;

  if (!qData || qData.length === 0) {
    const payload = { quizzes: [], fetchedAt: Date.now() };
    if (redis) await redis.set(cacheKey, payload, { ex: 3600 });
    return payload;
  }

  // 2. Fetch question counts AND attempts in parallel
  const [{ data: qCounts }, { data: attempts }] = await Promise.all([
    supabase
      .from("questions")
      .select("quiz_id")
      .in("quiz_id", qData.map((q: any) => q.id)),
    supabase
      .from("quiz_attempts")
      .select("id, quiz_id, total_score, max_score, percentage")
      .eq("student_id", profile.id)
      .in("quiz_id", qData.map((q: any) => q.id)),
  ]);

  // Build lookup maps
  const countMap: Record<string, number> = {};
  (qCounts || []).forEach((r: any) => {
    countMap[r.quiz_id] = (countMap[r.quiz_id] || 0) + 1;
  });
  const attemptMap: Record<string, any> = {};
  (attempts || []).forEach((a: any) => {
    attemptMap[a.quiz_id] = a;
  });

  // 4. Merge & Filter
  const merged: QuizItem[] = (qData || [])
    .map((q: any) => {
      const ps = q.passing_score || 50;
      const attempt = attemptMap[q.id] || null;

      let effort = null;
      if (attempt) {
        effort = {
          id: attempt.id,
          total_score: attempt.total_score || 0,
          max_score: attempt.max_score || 0,
          percentage: attempt.percentage || 0,
          is_passing: (attempt.percentage || 0) >= ps,
        };
      }

      return {
        id: q.id,
        title_ar: q.title_ar,
        title: q.title,
        duration_minutes: q.duration_minutes || 30,
        max_score: q.max_score || 0,
        passing_score: ps,
        status: q.status,
        course_id: q.course_id,
        questionsCount: countMap[q.id] || 0,
        attempt: effort,
      };
    });

  const payload: QuizzesPayload = {
    quizzes: merged,
    fetchedAt: Date.now()
  };

  if (redis) {
    try {
      await redis.set(cacheKey, payload, { ex: 86400 }); // 24 hours
    } catch (err) {
      console.error("[Redis] Quizzes write error:", err);
    }
  }

  return payload;
}

export async function invalidateQuizzesCache(userId: string) {
  await assertSelfOrAdmin(userId);
  if (!redis) return;
  try {
    const cacheKey = await buildQuizzesKey(userId);
    await redis.del(cacheKey);
    console.log(`🗑️ Invalidated quizzes cache for student: ${userId}`);
    revalidatePath("/quizzes");
  } catch (error) {
    console.error("Quizzes cache invalidation error:", error);
  }
}
