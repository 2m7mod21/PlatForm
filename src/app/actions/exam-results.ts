"use server";

import { createClient } from "@/lib/supabase/server";
import { assertSelfOrAdmin, verifyAdmin } from "@/lib/auth/verify-admin";
import { redis, buildCacheKey } from "@/lib/redis";
import { revalidatePath } from "next/cache";

export type ExamResultRow = {
  id: string;
  quiz_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  submitted_at: string;
  status: string;
  quizzes: {
    title_ar: string | null;
    title: string | null;
    passing_score: number | null;
  } | null;
};

export type ExamResultsPayload = {
  results: ExamResultRow[];
  fetchedAt: number;
};

export async function buildExamResultsKey(userId: string) {
  return buildCacheKey("student", userId, "exam_results");
}

export async function getExamResultsAction(): Promise<ExamResultsPayload | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = await buildExamResultsKey(user.id);

  if (redis) {
    try {
      const cached = await redis.get<ExamResultsPayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] Exam results cache HIT for student: ${user.id}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] Exam results read error:", err);
    }
  }

  console.log(`📡 [Supabase] Exam results cache MISS for student: ${user.id}. Fetching...`);

  const { data, error } = await supabase
    .from("quiz_attempts")
    .select(
      `id, quiz_id, total_score, max_score, percentage, submitted_at, status,
       quizzes ( title_ar, title, passing_score )`
    )
    .eq("student_id", user.id)
    .order("submitted_at", { ascending: false });

  if (error) {
    console.error("Error fetching exam results:", error);
    return null;
  }

  const payload: ExamResultsPayload = {
    results: (data as any) || [],
    fetchedAt: Date.now()
  };

  if (redis) {
    try {
      await redis.set(cacheKey, payload, { ex: 86400 }); // 24 hours
    } catch (err) {
      console.error("[Redis] Exam results write error:", err);
    }
  }

  return payload;
}

export async function invalidateExamResultsCache(userId: string) {
  await assertSelfOrAdmin(userId);
  if (!redis) return;
  try {
    const cacheKey = await buildExamResultsKey(userId);
    await redis.del(cacheKey);
    console.log(`🗑️ Invalidated exam results cache for student: ${userId}`);
    revalidatePath("/exam-results");
  } catch (error) {
    console.error("Exam results cache invalidation error:", error);
  }
}
