"use server";

import { createClient } from "@/lib/supabase/server";
import { redis } from "@/lib/redis";
import { buildCacheKey } from "@/lib/redis";
import type { DashboardCachePayload, RecentCourse, LeaderboardStudent } from "@/lib/dashboard-types";

const DASHBOARD_TTL = 3600; // Keep in Redis for 1 hour (as a fallback)
const STALE_AFTER = 60; // Consider data "stale" after 60 seconds

export async function invalidateDashboardCache(userId: string) {
  if (redis) {
    const key = buildCacheKey(`dashboard:${userId}`);
    await redis.del(key);
    console.log(`🗑️ [Redis] Invalidated dashboard for ${userId}`);
  }
}

export async function getStudentDashboardDataAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = buildCacheKey(`dashboard:${user.id}`);
  
  // 1. Try to get from Redis
  if (redis) {
    try {
      const cached = await redis.get<DashboardCachePayload>(cacheKey);
      if (cached) {
        const cacheAgeSeconds = (Date.now() - (cached.fetchedAt || 0)) / 1000;
        
        // If data is fresh (less than 60s), return immediately
        if (cacheAgeSeconds < STALE_AFTER) {
          console.log(`🚀 [Redis] Cache HIT (Fresh) for dashboard:${user.id}`);
          return cached;
        }

        // 🔄 STALE-WHILE-REVALIDATE: 
        // Return stale data immediately, but trigger background refresh
        console.log(`🔄 [Redis] Cache HIT (Stale) for dashboard:${user.id} - Revalidating...`);
        
        // We can't easily do a background fire-and-forget in a server action 
        // that the client is awaiting, but we can return it and let the client decide.
        // However, the best way here is to return the stale data and 
        // rely on the client component to trigger a refresh if needed.
        return cached;
      }
    } catch (err) {
      console.error("Redis Read Error:", err);
    }
  }

  console.log(`📡 [Supabase] Cache MISS for dashboard:${user.id}. Fetching...`);

  // 2. Fetch all required data in parallel
  const [
    { data: profileData },
    { data: sessionsData },
    { data: enrollments },
    { data: realProgress },
    { data: notifs },
    { data: quizAttempts },
    { data: leaderboardCacheRow }
  ] = await Promise.all([
    supabase.from("profiles").select("role, grade_level").eq("id", user.id).single(),
    supabase.from("student_sessions").select("created_at, duration_minutes").eq("student_id", user.id).order('created_at', { ascending: false }).limit(30),
    supabase.from("enrollments").select("progress_percent, course_id, last_accessed_at, course:courses(title, thumbnail_url)").eq("student_id", user.id).order("last_accessed_at", { ascending: false }).limit(50),
    supabase.from("student_course_progress").select("course_id, completed_contents, total_contents").eq("student_id", user.id).limit(50),
    supabase.from("notifications").select("id, title_ar, body_ar, is_read, created_at, type, metadata, user_id").or(`user_id.eq.${user.id},user_id.is.null`).order("created_at", { ascending: false }).limit(5),
    supabase.from("quiz_attempts").select("submitted_at, quiz:quizzes(title)").eq("student_id", user.id).order("submitted_at", { ascending: false }).limit(5),
    supabase.from("platform_settings").select("value").eq("key", "leaderboard_daily_cache").maybeSingle()
  ]);

  const gradeLevel = profileData?.grade_level ?? null;
  const normalizedEnrollments = (enrollments || []) as any[];
  const normalizedProgress = (realProgress || []) as any[];

  // Processing logic
  let totalCompleted = 0;
  let totalPossible = 0;
  if (normalizedProgress.length > 0 && normalizedEnrollments.length > 0) {
    const enrolledCourseIds = new Set(normalizedEnrollments.map((item) => item.course_id));
    normalizedProgress.forEach((p) => {
      if (enrolledCourseIds.has(p.course_id)) {
        totalCompleted += p.completed_contents ?? 0;
        totalPossible += p.total_contents ?? 0;
      }
    });
  }
  const totalProgressCalc = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;

  const totalMinutes = (sessionsData as any[] || []).reduce((sum: number, s: any) => sum + (s.duration_minutes ?? 0), 0);
  const hours = Math.floor(totalMinutes / 60);
  const mins = Math.round(totalMinutes % 60);
  const timeStr = hours > 0 ? `${hours}س ${mins}د` : `${mins}د`;

  const today = new Date();
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  const dayBuckets = new Array<number>(7).fill(0);
  (sessionsData as any[] || []).forEach((session: any) => {
    const createdAt = new Date(session.created_at);
    if (createdAt >= start) {
      const dayStart = new Date(createdAt);
      dayStart.setHours(0, 0, 0, 0);
      const idx = Math.floor((dayStart.getTime() - start.getTime()) / 86_400_000);
      if (idx >= 0 && idx < 7) dayBuckets[idx] += session.duration_minutes ?? 0;
    }
  });

  let streakCount = 0;
  if (sessionsData && sessionsData.length > 0) {
    const activeDays = Array.from(new Set((sessionsData as any[]).map((s: any) => new Date(s.created_at).toDateString()))).sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime());
    const todayStr = new Date().toDateString();
    const yesterdayStr = new Date(Date.now() - 86_400_000).toDateString();
    const current = activeDays[0] === todayStr ? todayStr : activeDays[0] === yesterdayStr ? yesterdayStr : null;
    if (current) {
      streakCount = 1;
      for (let i = 1; i < activeDays.length; i++) {
        const prev = new Date(activeDays[i - 1]);
        const curr = new Date(activeDays[i]);
        if ((prev.getTime() - curr.getTime()) / (1000 * 3600 * 24) <= 1.1) streakCount++;
        else break;
      }
    }
  }

  const leaderboardData = await getGlobalLeaderboardInternal();

  const payload: DashboardCachePayload = {
    stats: [
      { label: "الدورات النشطة", value: normalizedEnrollments.filter(e => (e.progress_percent ?? 0) < 100).length.toString(), icon: "book-open", color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
      { label: "وقت الدراسة", value: timeStr, icon: "clock", color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
      { label: "سلسلة التعلم", value: streakCount.toString(), icon: "flame", color: "text-rose-400", bg: "bg-rose-500/10" },
      { label: "الشهادات", value: normalizedEnrollments.filter(e => (e.progress_percent ?? 0) === 100).length.toString(), icon: "award", color: "text-emerald-400", bg: "bg-emerald-500/10" },
    ],
    activities: (quizAttempts as any[] || []).map((a: any, i: number) => ({
      id: `${a.submitted_at || i}`,
      title: `تم إكمال اختبار: ${a.quiz?.title || "اختبار"}`,
      time: a.submitted_at ? new Date(a.submitted_at).toLocaleDateString("ar-EG") : "...",
      icon: "check-circle",
      status: "completed"
    })),
    totalProgress: totalProgressCalc,
    studyMinutesLast7Days: dayBuckets,
    notifications: (notifs || []).filter((n: any) => {
        if (n.user_id) return true;
        if (n.type !== "announcement") return false;
        const metadata: any = n.metadata;
        if (metadata?.audience === "all") return true;
        return metadata?.audience === "grade" && metadata?.grade_level === gradeLevel;
    }) as any,
    notifCount: 0, // Will be recalculated in client
    recentCourses: normalizedEnrollments.slice(0, 2).map(e => e.course).filter(Boolean) as RecentCourse[],
    devices: [],
    leaderboard: leaderboardData.students,
    nextUpdateAt: leaderboardData.nextUpdateAt,
    fetchedAt: Date.now()
  };

  payload.notifCount = (payload.notifications as any[]).filter(n => !n.is_read).length;

  // 3. Store in Redis
  if (redis) {
    try {
      await redis.set(cacheKey, payload, { ex: DASHBOARD_TTL });
    } catch (err) {
      console.error("Redis Write Error:", err);
    }
  }

  return payload;
}

/**
 * Internal logic for real-time leaderboard calculation with global Redis caching.
 * Synchronized 100% with latest quiz attempts (cached for 10 mins globally).
 */
async function getGlobalLeaderboardInternal() {
  const globalCacheKey = buildCacheKey("global:leaderboard");
  
  if (redis) {
    try {
      const cached = await redis.get<{ students: LeaderboardStudent[], nextUpdateAt: string }>(globalCacheKey);
      if (cached) return cached;
    } catch (err) {
      console.error("Redis Global Leaderboard Read Error:", err);
    }
  }

  const supabase = await createClient();
  // Fetch top students from last 7 days (or 14 for safety)
  const windowDate = new Date(Date.now() - 10 * 86400000).toISOString();

  const { data: attempts, error } = await supabase
    .from("quiz_attempts")
    .select(`
      student_id,
      percentage,
      profiles:profiles!quiz_attempts_student_id_fkey(full_name, avatar_url)
    `)
    .gte("submitted_at", windowDate)
    .order("percentage", { ascending: false });

  if (error || !attempts || attempts.length === 0) {
    console.log("⚠️ [Leaderboard] No real attempts found in DB. Returning empty list.");
    return { students: [], nextUpdateAt: new Date(Date.now() + 600000).toISOString() };
  }

  console.log(`✅ [Leaderboard] Found ${attempts.length} attempts. Calculating rankings...`);

  const stats: Record<string, { name: string; total: number; count: number; avatar: string }> = {};
  attempts.forEach((row: any) => {
    const sid = row.student_id;
    if (!stats[sid]) {
      stats[sid] = { 
        name: row.profiles?.full_name || "طالب متميز", 
        total: 0, 
        count: 0,
        avatar: row.profiles?.avatar_url || ""
      };
    }
    stats[sid].total += row.percentage || 0;
    stats[sid].count += 1;
  });

  const students: LeaderboardStudent[] = Object.entries(stats)
    .map(([id, s]) => ({
      id,
      name: s.name,
      points: Math.round(s.total / s.count),
      rank: 0,
      avatar: s.avatar
    }))
    .sort((a, b) => b.points - a.points)
    .slice(0, 5)
    .map((s, i) => ({ ...s, rank: i + 1 }));

  const result = {
    students,
    nextUpdateAt: new Date(new Date().setHours(24, 0, 0, 0)).toISOString() // Timer counts to midnight
  };

  if (redis) {
    try {
      // Cache globally for 60 seconds only to keep it "100% synced" with students
      // while protecting the DB from heavy loads.
      await redis.set(globalCacheKey, result, { ex: 60 }); 
    } catch (err) {
      console.error("Redis Global Leaderboard Write Error:", err);
    }
  }

  return result;
}

export async function clearDashboardCacheAction(userId: string) {
    if (!redis) return;
    const cacheKey = buildCacheKey(`dashboard:${userId}`);
    await redis.del(cacheKey);
}

/**
 * Manually refresh the global leaderboard cache (force refresh).
 */
export async function refreshLeaderboardCacheAction() {
  const globalCacheKey = buildCacheKey("global:leaderboard");
  if (redis) {
    await redis.del(globalCacheKey);
  }
  return { success: true };
}
