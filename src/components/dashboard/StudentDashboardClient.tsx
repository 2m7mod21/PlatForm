"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/components/providers/LanguageContext";
import { useSessionGuard } from "@/hooks/useSessionGuard";
import { createClient } from "@/lib/supabase/client";
import {
  type LucideIcon,
  BookOpen,
  Award,
  Flame,
  Clock,
  CheckCircle2,
  TrendingUp,
  Bell,
  RefreshCw,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { toast } from "sonner";
import { buildScopedCacheKey, readClientCache, writeClientCache } from "@/lib/client-cache";
import { Button } from "@/components/ui/button";
import type {
  DashboardCachePayload,
  DashboardNotificationItem as NotificationItem,
  DashboardIconKey,
  RecentCourse,
  SerializableActivityItem,
  SerializableStatItem,
  LeaderboardStudent,
} from "@/lib/dashboard-types";
import { Leaderboard } from "./Leaderboard";
import { invalidateDashboardCache } from "@/app/actions/dashboard";
import { invalidateWalletCache } from "@/app/actions/wallet";
import { invalidateProfileCache } from "@/app/actions/profile-data";

const DASHBOARD_CACHE_TTL_MS = 60 * 1000; // 60 seconds cache for instant feel

type StatItem = {
  label: string;
  value: string;
  icon: LucideIcon;
  color: string;
  bg: string;
};

type ActivityItem = {
  id: string;
  title: string;
  time: string;
  icon: LucideIcon;
  status: string;
};

type EnrollmentRow = {
  course_id: string;
  progress_percent: number | null;
  last_accessed_at: string | null;
  course: RecentCourse | null;
};

type ProgressRow = {
  course_id: string;
  completed_contents: number | null;
  total_contents: number | null;
};

const dashboardIconMap: Record<DashboardIconKey, LucideIcon> = {
  "book-open": BookOpen,
  clock: Clock,
  flame: Flame,
  award: Award,
  "check-circle": CheckCircle2,
};

function StudyMinutesMiniChart({ series }: { series: number[] }) {
  const safe = series && series.length === 7 ? series : new Array(7).fill(0);
  const max = Math.max(1, ...safe);
  const total = safe.reduce((a, b) => a + b, 0);

  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--muted)]/50 p-5">
      <div className="flex items-center justify-between flex-row-reverse mb-4">
        <div className="text-right">
          <div className="text-[10px] font-black uppercase tracking-widest text-[var(--muted-foreground)]">الإجمالي</div>
          <div className="text-xl font-black tabular-nums text-[var(--foreground)]">{Math.round(total)} د</div>
        </div>
        <div className="text-left" dir="ltr">
          <div className="text-[10px] font-black uppercase tracking-widest text-[var(--muted-foreground)]">MAX/DAY</div>
          <div className="text-sm font-black tabular-nums text-[var(--foreground)]">{Math.round(max)} د</div>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-24">
        {safe.map((val, idx) => {
          const h = Math.max(6, Math.round((val / max) * 100));
          return (
            <div key={idx} className="flex flex-col items-center gap-2">
              <div className="w-full h-24 flex items-end">
                <div
                  className="w-full rounded-2xl bg-primary/20 overflow-hidden border border-primary/20"
                  title={`${Math.round(val)} دقيقة`}
                >
                  <div
                    className="w-full bg-primary rounded-2xl"
                    style={{ height: `${h}%` }}
                  />
                </div>
              </div>
              <span className="text-[9px] font-black text-muted-foreground tabular-nums">
                {idx + 1}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function hydrateStats(items: SerializableStatItem[]): StatItem[] {
  return items.map((item) => ({
    ...item,
    icon: dashboardIconMap[item.icon] || BookOpen,
  }));
}

function hydrateActivities(items: SerializableActivityItem[]): ActivityItem[] {
  return items.map((item, index) => ({
    ...item,
    id: item.id || `activity-${index}`,
    icon: dashboardIconMap[item.icon] || CheckCircle2,
  }));
}

function createDefaultStats(): StatItem[] {
  return [
    { label: "الدورات النشطة", value: "0", icon: BookOpen, color: "text-primary", bg: "bg-primary/10" },
    { label: "وقت الدراسة", value: "0", icon: Clock, color: "text-primary", bg: "bg-primary/10" },
    { label: "سلسلة التعلم", value: "0", icon: Flame, color: "text-rose-400", bg: "bg-rose-500/10" },
    { label: "الشهادات", value: "0", icon: Award, color: "text-emerald-400", bg: "bg-emerald-500/10" },
  ];
}

type StudentDashboardClientProps = {
  initialData?: DashboardCachePayload | null;
};

export default function StudentDashboardClient({
  initialData = null,
}: StudentDashboardClientProps) {
  const { profile } = useAuth();
  useLanguage();
  // ── Real-time single-session guard ──────────────────────────────────────
  useSessionGuard(profile?.id);
  // ────────────────────────────────────────────────────────────────────────
  const [supabase] = useState(() => createClient());

  const [stats, setStats] = useState<StatItem[]>(() =>
    initialData ? hydrateStats(initialData.stats) : createDefaultStats()
  );
  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    initialData ? hydrateActivities(initialData.activities) : []
  );
  const [totalProgress, setTotalProgress] = useState(initialData?.totalProgress ?? 0);
  const [studyMinutesLast7Days, setStudyMinutesLast7Days] = useState<number[]>(
    initialData?.studyMinutesLast7Days ?? [],
  );
  const [notifCount, setNotifCount] = useState(initialData?.notifCount ?? 0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardStudent[]>(initialData?.leaderboard ?? []);
  const [nextUpdateAt, setNextUpdateAt] = useState<string | undefined>(initialData?.nextUpdateAt);
  const [loading, setLoading] = useState(!initialData);

  const cacheKey = buildScopedCacheKey("student-dashboard", profile?.id);

  const applyPayload = useCallback((payload: DashboardCachePayload) => {
    setStats(hydrateStats(payload.stats));
    setActivities(hydrateActivities(payload.activities));
    setTotalProgress(payload.totalProgress);
    setStudyMinutesLast7Days(payload.studyMinutesLast7Days ?? []);
    setNotifCount(payload.notifCount);
    setLeaderboard(payload.leaderboard || []);
    setNextUpdateAt(payload.nextUpdateAt);
  }, []);

  const fetchDashboardData = useCallback(async () => {
    if (!profile?.id) return;

    try {
      // Parallel fetch using client-side supabase
      const [
        { data: profileData },
        { data: sessionsData },
        { data: enrollments },
        { data: realProgress },
        { data: notifs },
        { data: quizAttempts },
        { data: leaderboardCacheRow }
      ] = await Promise.all([
        supabase.from("profiles").select("role, grade_level").eq("id", profile.id).single(),
        supabase.from("student_sessions").select("created_at, duration_minutes").eq("student_id", profile.id).order('created_at', { ascending: false }).limit(30),
        supabase.from("enrollments").select("progress_percent, course_id, last_accessed_at, course:courses(title, thumbnail_url)").eq("student_id", profile.id).order("last_accessed_at", { ascending: false }).limit(50),
        supabase.from("student_course_progress").select("course_id, completed_contents, total_contents").eq("student_id", profile.id).limit(50),
        supabase.from("notifications").select("id, title_ar, body_ar, is_read, created_at, type, metadata, user_id").or(`user_id.eq.${profile.id},user_id.is.null`).order("created_at", { ascending: false }).limit(5),
        supabase.from("quiz_attempts").select("submitted_at, quiz:quizzes(title)").eq("student_id", profile.id).order("submitted_at", { ascending: false }).limit(5),
        supabase.from("platform_settings").select("value").eq("key", "leaderboard_daily_cache").maybeSingle()
      ]);

      const gradeLevel = profileData?.grade_level ?? null;
      const normalizedEnrollments = (enrollments || []) as EnrollmentRow[];
      const normalizedProgress = (realProgress || []) as ProgressRow[];

      const normalizedNotifications = (notifs as any[] || []).filter((notification: NotificationItem) => {
        if (notification.user_id) return true;
        if (notification.type !== "announcement") return false;
        const metadata: any = notification.metadata;
        if (metadata?.audience === "all") return true;
        return metadata?.audience === "grade" && metadata?.grade_level === gradeLevel;
      });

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

      // Build last-7-days study minutes series (oldest -> newest)
      const today = new Date();
      const start = new Date(today);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 6);

      const dayBuckets = new Array<number>(7).fill(0);
      (sessionsData as any[] || []).forEach((session: any) => {
        const createdAt = new Date(session.created_at);
        if (Number.isNaN(createdAt.getTime())) return;
        if (createdAt < start) return;
        const dayStart = new Date(createdAt);
        dayStart.setHours(0, 0, 0, 0);
        const idx = Math.floor((dayStart.getTime() - start.getTime()) / 86_400_000);
        if (idx >= 0 && idx < 7) {
          dayBuckets[idx] += session.duration_minutes ?? 0;
        }
      });

      let streakCount = 0;
      if (sessionsData && sessionsData.length > 0) {
        const activeDays = Array.from(new Set((sessionsData as any[]).map((s: any) => new Date(s.created_at).toDateString()))).sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime());
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86_400_000).toDateString();
        const current = activeDays[0] === today ? today : activeDays[0] === yesterday ? yesterday : null;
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

      const leaderboardData = leaderboardCacheRow?.value ? JSON.parse(leaderboardCacheRow.value).students : [];

      const payload: DashboardCachePayload = {
        stats: [
          { label: "الدورات النشطة", value: normalizedEnrollments.filter(e => (e.progress_percent ?? 0) < 100).length.toString(), icon: "book-open", color: "text-primary", bg: "bg-primary/10" },
          { label: "وقت الدراسة", value: timeStr, icon: "clock", color: "text-primary", bg: "bg-primary/10" },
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
        notifications: normalizedNotifications as any,
        notifCount: normalizedNotifications.filter(n => !n.is_read).length,
        recentCourses: normalizedEnrollments.slice(0, 2).map(e => e.course).filter(Boolean) as RecentCourse[],
        devices: [],
        leaderboard: leaderboardData,
        fetchedAt: Date.now()
      };

      applyPayload(payload);
      writeClientCache(cacheKey, payload);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [profile, supabase, applyPayload, cacheKey]);

  useEffect(() => {
    const cached = readClientCache<DashboardCachePayload>(cacheKey, DASHBOARD_CACHE_TTL_MS);

    // Determine best data
    let bestData: DashboardCachePayload | null = null;
    if (initialData && cached.data) {
      const serverTime = initialData.fetchedAt || 0;
      const clientTime = cached.updatedAt || 0;
      if (serverTime >= clientTime) {
        bestData = initialData;
      } else {
        bestData = cached.data;
      }
    } else {
      bestData = initialData || cached.data;
    }

    if (bestData) {
      applyPayload(bestData);
      setLoading(false);
      // Sync cache if we used initialData
      if (bestData === initialData) {
        writeClientCache(cacheKey, initialData);
      }
    }

    // Only fetch fresh data if:
    // 1. No data at all (nothing cached and no server data)
    // 2. Cache is older than 60 seconds (stale)
    let shouldFetch = !bestData;
    if (bestData) {
      const ageMs = cached.updatedAt ? (Date.now() - cached.updatedAt) : (Date.now() - (bestData.fetchedAt || 0));
      shouldFetch = ageMs > 60 * 1000; // Fetch if older than 60 seconds
    }

    if (shouldFetch) {
      void fetchDashboardData();
    } else {
      setLoading(false);
    }
  }, [applyPayload, cacheKey, initialData, profile?.id, fetchDashboardData]);


  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center bg-[var(--background)]">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-primary border-t-primary rounded-full animate-spin" />
          <Award className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 max-w-[1400px] mx-auto rtl" dir="rtl">
      {/* ── بطاقة الترحيب ── */}
      <div className="relative bg-primary rounded-3xl p-5 sm:p-6 shadow-2xl flex flex-col justify-between text-primary-foreground gap-4">
        <div className="absolute inset-0 bg-black/10 pointer-events-none rounded-3xl" />
        {/* الصف العلوي */}
        <div className="flex items-start justify-between w-full">
          <div className="text-right">
            <h2 className="text-lg sm:text-2xl font-black">أهلًا بيك، {profile?.full_name?.split(" ")[0] || "بطلنا"} 👋</h2>
            <p className="text-[12px] opacity-70 font-medium mt-0.5">جاهز لمغامرتنا النهارده؟</p>
          </div>
          <button onClick={() => setShowNotifs(!showNotifs)} className="relative w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all active:scale-95 shrink-0">
            <Bell className="w-5 h-5 text-white" />
            {notifCount > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-primary">{notifCount}</span>}
          </button>
        </div>
        {/* الصف السفلي: الرصيد + الأزرار */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col text-right">
            <span className="text-[10px] opacity-50 uppercase tracking-widest font-bold">رصيدك الحالي بالمحفظة</span>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-xl sm:text-2xl font-black tabular-nums">{profile?.wallet_balance?.toLocaleString("en-US", { minimumFractionDigits: 2 }) || "0.00"}</span>
              <span className="text-xs font-bold opacity-60">جنيه مصري</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                if (profile?.id) {
                  setLoading(true);
                  await invalidateDashboardCache(profile.id);
                  await invalidateWalletCache(profile.id);
                  await invalidateProfileCache(profile.id);
                  await fetchDashboardData();
                }
              }}
              className="bg-white/10 text-white border-white/20 px-3 py-2 h-9 rounded-xl font-bold text-xs shadow-xl hover:bg-white/20 transition-all flex gap-1.5 items-center"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
              تحديث
            </Button>
            <Link href="/wallet">
              <button className="bg-primary-foreground text-primary px-4 py-2 h-9 rounded-xl font-bold text-xs shadow-xl hover:scale-105 active:scale-95 transition-all whitespace-nowrap">شحن المحفظة</button>
            </Link>
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="relative overflow-hidden bg-card rounded-[2rem] p-5 sm:p-8 border-2 border-[var(--border)] shadow-[var(--card-shadow)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 text-right">
                <div className="flex items-center gap-3 justify-end">
                  <h3 className="font-black text-base sm:text-xl text-[var(--foreground)] tracking-tight">إنجازك الدراسي الكلي</h3>
                  <div className="w-9 h-9 rounded-2xl bg-primary flex items-center justify-center text-primary-foreground shrink-0"><TrendingUp className="w-5 h-5" /></div>
                </div>
                <p className="text-[11px] text-[var(--foreground)]/70 font-black">يتم تحديث هذا المؤشر تلقائيًا بناءً على الدروس والاختبارات</p>
              </div>
              <div className="flex items-center gap-3 bg-[var(--muted)] px-4 py-2.5 rounded-2xl border border-[var(--border)] self-start sm:self-auto shrink-0">
                <span className="text-2xl sm:text-3xl font-black text-primary tabular-nums" dir="ltr">%{totalProgress}</span>
                <div className="w-px h-7 bg-[var(--border)]" />
                <span className="text-[9px] font-black text-[var(--muted-foreground)] uppercase tracking-widest leading-tight">المستوى<br/>الحالي</span>
              </div>
            </div>
            <div className="mt-5 relative h-3.5 bg-[var(--muted)] rounded-full overflow-hidden">
              <motion.div initial={{ width: 0 }} animate={{ width: `${totalProgress}%` }} transition={{ duration: 1.5, ease: "circOut" }} className="absolute inset-y-0 right-0 bg-primary rounded-full shadow-[0_0_15px_rgba(var(--primary-rgb),0.4)]" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.map((stat) => (
              <motion.div key={stat.label} whileHover={{ y: -3 }} className="bg-card p-3 sm:p-4 rounded-2xl border-2 border-[var(--border)] shadow-[var(--card-shadow)] flex flex-col items-center gap-2">
                <div className={cn("w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0", stat.bg, stat.color)}><stat.icon className="w-4 h-4 sm:w-5 sm:h-5" /></div>
                <div className="text-center">
                  <p className="text-lg sm:text-xl font-black text-[var(--foreground)] tabular-nums">{stat.value}</p>
                  <p className="text-[8px] sm:text-[9px] font-bold text-[var(--foreground)]/60 uppercase tracking-wider leading-tight">{stat.label}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-primary p-5 sm:p-6 rounded-3xl text-primary-foreground space-y-3 shadow-xl text-right relative overflow-hidden">
            <div className="absolute inset-0 bg-black/20 pointer-events-none" />
            <h3 className="font-bold text-sm flex items-center gap-2 justify-end relative z-10">تحفيز اليوم <Award className="w-5 h-5 opacity-80" /></h3>
            <p className="text-white/70 text-xs italic leading-relaxed relative z-10">&quot;إن الطريق إلى القمة يتطلب صبرًا ومثابرة، وأنت الآن في منتصف هذا الطريق، لا تتوقف فالنهاية مذهلة.&quot;</p>
            <div className="relative z-10 pt-1"><span className="text-[10px] font-bold">- مستر مسعود شوقي</span></div>
          </div>

          {/* <Leaderboard students={leaderboard} nextUpdateAt={nextUpdateAt} /> */}
        </div>
      </div>
    </div>
  );
}
