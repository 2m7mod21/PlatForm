"use server";

import { createClient } from "@/lib/supabase/server";
import { redis } from "@/lib/redis";
import { buildCacheKey } from "@/lib/redis";

const EXAM_PROGRESS_TTL = 3600 * 2; // 2 hours (enough for any exam)

export async function saveExamProgressAction(quizId: string, answers: Record<string, string>, timeLeft: number) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false };

  const key = buildCacheKey(`exam_progress:${user.id}:${quizId}`);
  const payload = {
    answers,
    timeLeft,
    updatedAt: Date.now()
  };

  if (!redis) return { success: true }; // Fallback to no-op

  try {
    await redis.set(key, payload, { ex: EXAM_PROGRESS_TTL });
    return { success: true };
  } catch (err) {
    console.error("Redis Exam Save Error:", err);
    return { success: false };
  }
}

export async function getExamProgressAction(quizId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const key = buildCacheKey(`exam_progress:${user.id}:${quizId}`);

  if (!redis) return null;

  try {
    const cached = await redis.get<{ answers: Record<string, string>; timeLeft: number }>(key);
    return cached;
  } catch (err) {
    console.error("Redis Exam Read Error:", err);
    return null;
  }
}

export async function clearExamProgressAction(quizId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
  
    if (!redis) return;
    const key = buildCacheKey(`exam_progress:${user.id}:${quizId}`);
    await redis.del(key);
}

export async function lockExamAction(quizId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
  
    if (!redis) return;
    const key = buildCacheKey(`exam_lock:${user.id}:${quizId}`);
    await redis.set(key, "true", { ex: EXAM_PROGRESS_TTL });
}

export async function isExamLockedAction(quizId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
  
    if (!redis) return false;
    const key = buildCacheKey(`exam_lock:${user.id}:${quizId}`);
    const locked = await redis.get(key);
    return locked === "true";
}
