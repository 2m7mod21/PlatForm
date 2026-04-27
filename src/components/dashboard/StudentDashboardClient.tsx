"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/components/providers/LanguageContext";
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
  Shield,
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
  DeviceItem,
  RecentCourse,
  SerializableActivityItem,
  SerializableStatItem,
  LeaderboardStudent,
} from "@/lib/dashboard-types";
import { ConnectedDevicesPanel } from "./ConnectedDevicesPanel";
import { Leaderboard } from "./Leaderboard";

const DASHBOARD_CACHE_TTL_MS = 20_000;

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
    { label: "الدورات النشطة", value: "0", icon: BookOpen, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
    { label: "وقت الدراسة", value: "0", icon: Clock, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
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
  const [supabase] = useState(() => createClient());

  const [stats, setStats] = useState<StatItem[]>(() =>
    initialData ? hydrateStats(initialData.stats) : createDefaultStats()
  );
  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    initialData ? hydrateActivities(initialData.activities) : []
  );
  const [totalProgress, setTotalProgress] = useState(initialData?.totalProgress ?? 0);
  const [notifCount, setNotifCount] = useState(initialData?.notifCount ?? 0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [devices, setDevices] = useState<DeviceItem[]>(initialData?.devices ?? []);
  const [leaderboard, setLeaderboard] = useState<LeaderboardStudent[]>(initialData?.leaderboard ?? []);
  const [nextUpdateAt, setNextUpdateAt] = useState<string | undefined>(initialData?.nextUpdateAt);
  const [isDeletingDevice, setIsDeletingDevice] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialData);
  const [isDeviceBlocked, setIsDeviceBlocked] = useState(false);

  const cacheKey = buildScopedCacheKey("student-dashboard", profile?.id);

  const applyPayload = useCallback((payload: DashboardCachePayload) => {
    setStats(hydrateStats(payload.stats));
    setActivities(hydrateActivities(payload.activities));
    setTotalProgress(payload.totalProgress);
    setNotifCount(payload.notifCount);
    setDevices(payload.devices);
    setLeaderboard(payload.leaderboard || []);
    setNextUpdateAt(payload.nextUpdateAt);

    if (profile?.role !== 'admin' && profile?.role !== 'super_admin') {
       const currentDeviceId = typeof window !== 'undefined' ? localStorage.getItem('manasa_device_id') : null;
       const isCurrentDeviceRegistered = payload.devices.some(d => d.device_id === currentDeviceId);
       if (!isCurrentDeviceRegistered && payload.devices.length >= 2) {
          setIsDeviceBlocked(true);
       } else {
          setIsDeviceBlocked(false);
       }
    }
  }, [profile]);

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
        { data: userDevices },
        { data: leaderboardCacheRow }
      ] = await Promise.all([
        supabase.from("profiles").select("role, grade_level").eq("id", profile.id).single(),
        supabase.from("student_sessions").select("created_at, duration_minutes").eq("student_id", profile.id).order('created_at', { ascending: false }).limit(200),
        supabase.from("enrollments").select("progress_percent, course_id, last_accessed_at, course:courses(title, thumbnail_url)").eq("student_id", profile.id).order("last_accessed_at", { ascending: false }).limit(50),
        supabase.from("student_course_progress").select("course_id, completed_contents, total_contents").eq("student_id", profile.id).limit(50),
        supabase.from("notifications").select("id, title_ar, body_ar, is_read, created_at, type, metadata, user_id").or(`user_id.eq.${profile.id},user_id.is.null`).order("created_at", { ascending: false }).limit(5),
        supabase.from("quiz_attempts").select("submitted_at, quiz:quizzes(title)").eq("student_id", profile.id).order("submitted_at", { ascending: false }).limit(5),
        supabase.from("user_devices").select("id, device_id, device_name, last_seen").eq("user_id", profile.id).order("last_seen", { ascending: false }).limit(10),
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

      let streakCount = 0;
      if (sessionsData && sessionsData.length > 0) {
        const activeDays = Array.from(new Set((sessionsData as any[]).map((s: any) => new Date(s.created_at).toDateString()))).sort((a: string, b: string) => new Date(b).getTime() - new Date(a).getTime());
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86_400_000).toDateString();
        const current = activeDays[0] === today ? today : activeDays[0] === yesterday ? yesterday : null;
        if (current) {
          streakCount = 1;
          for (let i = 1; i < activeDays.length; i++) {
            const prev = new Date(activeDays[i-1]);
            const curr = new Date(activeDays[i]);
            if ((prev.getTime() - curr.getTime()) / (1000 * 3600 * 24) <= 1.1) streakCount++;
            else break;
          }
        }
      }

      const leaderboardData = leaderboardCacheRow?.value ? JSON.parse(leaderboardCacheRow.value).students : [];
      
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
        notifications: normalizedNotifications as any,
        notifCount: normalizedNotifications.filter(n => !n.is_read).length,
        recentCourses: normalizedEnrollments.slice(0, 2).map(e => e.course).filter(Boolean) as RecentCourse[],
        devices: (userDevices || []) as any,
        leaderboard: leaderboardData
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

    if (cached.data) {
      applyPayload(cached.data);
      setLoading(false);
      // Background fetch to refresh data
      void fetchDashboardData();
    } else if (initialData) {
      applyPayload(initialData);
      writeClientCache(cacheKey, initialData);
      setLoading(false);
      // Background fetch to refresh data
      void fetchDashboardData();
    } else {
      // First time, no cache and no initial data
      void fetchDashboardData();
    }
  }, [applyPayload, cacheKey, initialData, profile?.id, fetchDashboardData]);

  const removeDevice = async (deviceId: string) => {
    setIsDeletingDevice(deviceId);
    try {
      const deviceToDelete = devices.find(d => d.id === deviceId);
      const currentDeviceId = typeof window !== 'undefined' ? localStorage.getItem('manasa_device_id') : null;

      const { error } = await supabase
        .from("user_devices")
        .delete()
        .eq("id", deviceId);

      if (error) {
        throw error;
      }

      if (deviceToDelete && deviceToDelete.device_id === currentDeviceId) {
        localStorage.removeItem('manasa_device_id');
        await supabase.auth.signOut();
        window.location.href = '/login';
        return;
      }

      setDevices((current) => current.filter((device) => device.id !== deviceId));
      
      document.cookie = "manasa-user-devices=; path=/; max-age=0";
      toast.success("تم إزالة الجهاز بنجاح");
    } catch (err) {
      const message = err instanceof Error ? err.message : "خطأ غير معروف";
      toast.error(`فشل في إزالة الجهاز: ${message}`);
    } finally {
      setIsDeletingDevice(null);
    }
  };

  if (isDeviceBlocked) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md rtl" dir="rtl">
        <motion.div 
           initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
           className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] shadow-2xl border-2 border-rose-100 dark:border-rose-900/30 p-8 text-center space-y-6"
        >
           <div className="w-20 h-20 bg-rose-50 dark:bg-rose-900/20 rounded-[1.5rem] flex items-center justify-center mx-auto text-rose-500 shadow-xl shadow-rose-500/10">
              <Shield className="w-10 h-10" />
           </div>
           <div className="space-y-2">
              <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase">عذراً! تم تجاوز عدد الأجهزة</h2>
              <p className="text-sm font-bold text-slate-500 dark:text-slate-400 leading-relaxed">
                 لا يمكنك الدخول للمنصة من أكثر من **جهازين** في نفس الوقت. 
                 يرجى تسجيل الخروج من أجهزتك الأخرى أولاً لتتمكن من استخدام هذا الجهاز.
              </p>
           </div>
           <Button onClick={async () => { await supabase.auth.signOut(); window.location.href = '/login'; }} className="w-full h-14 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-rose-500/20 active:scale-[0.98] transition-all">
              حسناً، تسجيل الخروج
           </Button>
        </motion.div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center bg-slate-50 dark:bg-[#0B0C10]">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-[var(--primary-soft)] border-t-[var(--primary)] rounded-full animate-spin" />
          <Award className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-[var(--primary)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 max-w-[1400px] mx-auto rtl" dir="rtl">
      <div className="relative h-44 bg-[var(--primary)] rounded-3xl p-6 shadow-2xl flex flex-col justify-between text-[var(--primary-foreground)]">
        <div className="absolute inset-0 bg-black/10 pointer-events-none rounded-3xl" />
        <div className="flex items-start justify-between w-full">
          <div className="text-right">
            <h2 className="text-xl md:text-2xl font-black">أهلًا بيك، {profile?.full_name?.split(" ")[0] || "بطلنا"}</h2>
            <p className="text-[13px] text-white/70 font-medium mt-1">جاهز لمغامرتنا النهارده؟</p>
          </div>
          <div className="relative">
            <button onClick={() => setShowNotifs(!showNotifs)} className="relative w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all active:scale-95">
              <Bell className="w-5 h-5 text-white" />
              {notifCount > 0 && <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-[var(--primary)]">{notifCount}</span>}
            </button>
          </div>
        </div>

        <div className="flex items-end justify-between w-full">
          <div className="flex flex-col text-right">
            <span className="text-[10px] text-white/50 uppercase tracking-widest font-bold">رصيدك الحالي بالمحفظة</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black tabular-nums">{profile?.wallet_balance?.toLocaleString("en-US", { minimumFractionDigits: 2 }) || "0.00"}</span>
              <span className="text-xs font-bold opacity-60">جنيه مصري</span>
            </div>
          </div>
          <Link href="/wallet">
            <button className="bg-[var(--primary-foreground)] text-[var(--primary)] px-6 py-2.5 rounded-xl font-bold text-sm shadow-xl hover:scale-105 active:scale-95 transition-all">شحن المحفظة</button>
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="relative overflow-hidden bg-white dark:bg-[#0C121E] rounded-[2.5rem] p-8 border-2 border-[var(--border)] shadow-[var(--card-shadow)] group">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 text-right">
                <div className="flex items-center gap-3 justify-end">
                  <h3 className="font-black text-xl text-[var(--foreground)] tracking-tight">إنجازك الدراسي الكلي</h3>
                  <div className="w-10 h-10 rounded-2xl bg-[var(--primary-soft)] flex items-center justify-center text-[var(--primary)]"><TrendingUp className="w-5 h-5" /></div>
                </div>
                <p className="text-[11px] text-[var(--foreground)]/70 font-black">يتم تحديث هذا المؤشر تلقائيًا بناءً على الدروس والاختبارات التي تنهيها</p>
              </div>
              <div className="flex items-center gap-4 bg-[var(--foreground)]/5 dark:bg-slate-800/50 px-6 py-3 rounded-2xl border border-[var(--border)]">
                <span className="text-3xl font-black text-[var(--primary)] tabular-nums" dir="ltr">%{totalProgress}</span>
                <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-tight">المستوى الحالي</span>
              </div>
            </div>
            <div className="mt-8 relative h-4 bg-[var(--foreground)]/5 dark:bg-slate-800 rounded-full overflow-hidden p-[2px]">
              <motion.div initial={{ width: 0 }} animate={{ width: `${totalProgress}%` }} transition={{ duration: 1.5, ease: "circOut" }} className="absolute inset-y-0 right-0 bg-[var(--primary)] rounded-full shadow-[0_0_15px_rgba(var(--primary-rgb),0.4)]" />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat) => (
              <motion.div key={stat.label} whileHover={{ y: -4 }} className="bg-white dark:bg-[#0C121E] p-4 rounded-2xl border-2 border-[var(--border)] shadow-[var(--card-shadow)] group flex flex-col items-center gap-2">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", stat.bg, stat.color)}><stat.icon className="w-5 h-5" /></div>
                <div className="text-center">
                  <p className="text-xl font-black text-[var(--foreground)] tabular-nums">{stat.value}</p>
                  <p className="text-[9px] font-bold text-[var(--foreground)]/60 uppercase tracking-widest">{stat.label}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[var(--primary)] p-6 rounded-3xl text-[var(--primary-foreground)] space-y-4 shadow-xl text-right relative overflow-hidden">
             <div className="absolute inset-0 bg-black/20 pointer-events-none" />
             <h3 className="font-bold text-md flex items-center gap-2 justify-end relative z-10">تحفيز اليوم <Award className="w-5 h-5 opacity-80" /></h3>
             <p className="text-white/70 text-xs italic leading-relaxed">&quot;إن الطريق إلى القمة يتطلب صبرًا ومثابرة، وأنت الآن في منتصف هذا الطريق، لا تتوقف فالنهاية مذهلة.&quot;</p>
             <div className="pt-2"><span className="text-[10px] font-bold">- Mr. Ahmed Samara</span></div>
          </div>

          <Leaderboard students={leaderboard} nextUpdateAt={nextUpdateAt} />
        </div>
      </div>

      <ConnectedDevicesPanel devices={devices} maxDevices={2} isDeletingDevice={isDeletingDevice} onRemove={removeDevice} />
    </div>
  );
}
