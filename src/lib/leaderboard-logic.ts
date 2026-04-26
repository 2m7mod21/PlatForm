import { createAdminClient } from "./supabase/admin";
import type { LeaderboardStudent } from "./dashboard-types";

const LEADERBOARD_CACHE_KEY = "leaderboard_daily_cache";

export async function getLeaderboardData(): Promise<{ students: LeaderboardStudent[], nextUpdateAt: string }> {
  const admin = createAdminClient();
  
  // Calculate next update time (Next midnight Cairo time - UTC+3)
  const now = new Date();
  const nextUpdate = new Date();
  nextUpdate.setUTCHours(21, 0, 0, 0); // 21:00 UTC is 12:00 AM Cairo
  if (nextUpdate <= now) {
    nextUpdate.setUTCDate(nextUpdate.getUTCDate() + 1);
  }

  try {
    // 1. Check if we have a valid cache in platform_settings
    const { data: cacheRow } = await admin
      .from("platform_settings")
      .select("value")
      .eq("key", LEADERBOARD_CACHE_KEY)
      .maybeSingle();

    if (cacheRow && cacheRow.value) {
      const cached = JSON.parse(cacheRow.value);
      const lastUpdate = new Date(cached.updatedAt);
      
      const prevMidnight = new Date(nextUpdate);
      prevMidnight.setUTCDate(prevMidnight.getUTCDate() - 1);
      
      if (lastUpdate > prevMidnight && cached.students && cached.students.length > 0) {
        return {
          students: cached.students,
          nextUpdateAt: nextUpdate.toISOString()
        };
      }
    }
  } catch (err) {
    console.error("Leaderboard cache read failed:", err);
  }

  // 2. Cache expired or missing -> Recalculate
  let students: LeaderboardStudent[] = [];

  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 7);
    
    const { data: allAttempts } = await admin
      .from("quiz_attempts")
      .select("student_id, percentage")
      .gte("submitted_at", sevenDaysAgo.toISOString());

    if (allAttempts && allAttempts.length > 0) {
      const studentIds = Array.from(new Set(allAttempts.map(a => a.student_id)));
      const { data: studentProfiles } = await admin
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", studentIds);

      const profileMap: Record<string, { name: string, avatar: string }> = {};
      (studentProfiles || []).forEach(p => {
        profileMap[p.id] = { name: p.full_name || "طالب مجتهد", avatar: p.avatar_url || "" };
      });

      const studentAgg: Record<string, { total: number, count: number }> = {};
      allAttempts.forEach(a => {
        if (!studentAgg[a.student_id]) studentAgg[a.student_id] = { total: 0, count: 0 };
        studentAgg[a.student_id].total += a.percentage || 0;
        studentAgg[a.student_id].count += 1;
      });

      students = Object.entries(studentAgg)
        .map(([id, stats]) => ({
          id,
          name: profileMap[id]?.name || "طالب مجتهد",
          avatar: profileMap[id]?.avatar || "",
          points: Math.round(stats.total / stats.count),
          rank: 0
        }))
        .sort((a, b) => b.points - a.points)
        .slice(0, 5)
        .map((s, idx) => ({ ...s, rank: idx + 1 }));
    }
  } catch (err) {
    console.error("Leaderboard calculation failed:", err);
  }

  if (students.length === 0) {
    students = [
      { id: "demo-1", name: "محمود علي (تجريبي)", points: 98, rank: 1, avatar: "" },
      { id: "demo-2", name: "سارة حسن (تجريبي)", points: 95, rank: 2, avatar: "" },
      { id: "demo-3", name: "أحمد إبراهيم (تجريبي)", points: 92, rank: 3, avatar: "" },
    ];
  }

  // 3. Save to cache (Fire and forget to avoid blocking)
  try {
    const cacheData = { updatedAt: now.toISOString(), students };
    await admin.from("platform_settings").upsert({
      key: LEADERBOARD_CACHE_KEY,
      value: JSON.stringify(cacheData)
    }, { onConflict: "key" });
  } catch (err) {
    console.error("Leaderboard cache write failed:", err);
  }

  return {
    students,
    nextUpdateAt: nextUpdate.toISOString()
  };
}
