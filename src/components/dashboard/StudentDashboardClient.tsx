"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
  ChevronLeft,
  X,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import { buildScopedCacheKey, clearClientCache, readClientCache, updateClientCache, writeClientCache } from "@/lib/client-cache";
import { ConnectedDevicesPanel } from "./ConnectedDevicesPanel";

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

type DashboardIconKey = "book-open" | "clock" | "flame" | "award" | "check-circle";

type SerializableStatItem = {
  label: string;
  value: string;
  icon: DashboardIconKey;
  color: string;
  bg: string;
};

type SerializableActivityItem = {
  id: string;
  title: string;
  time: string;
  icon: DashboardIconKey;
  status: string;
};

type NotificationItem = {
  id: string;
  title_ar: string | null;
  body_ar: string | null;
  is_read: boolean;
  created_at: string;
  type?: string;
  metadata?: any;
  user_id?: string | null;
};

type RecentCourse = {
  title: string;
  thumbnail_url: string | null;
};

type DeviceItem = {
  id: string;
  device_id: string;
  device_name: string | null;
  last_seen: string;
};

type SessionRow = {
  created_at: string;
  duration_minutes: number | null;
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

type QuizAttemptRow = {
  submitted_at: string | null;
  quiz: {
    title: string | null;
  } | null;
};

type DashboardCachePayload = {
  stats: SerializableStatItem[];
  activities: SerializableActivityItem[];
  totalProgress: number;
  notifications: NotificationItem[];
  notifCount: number;
  recentCourses: RecentCourse[];
  devices: DeviceItem[];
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

export default function StudentDashboardClient() {
  const { profile } = useAuth();
  useLanguage();
  const [supabase] = useState(() => createClient());
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [stats, setStats] = useState<StatItem[]>(createDefaultStats);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [totalProgress, setTotalProgress] = useState(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifCount, setNotifCount] = useState(0);
  const [showNotifs, setShowNotifs] = useState(false);
  const [recentCourses, setRecentCourses] = useState<RecentCourse[]>([]);
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [isDeletingDevice, setIsDeletingDevice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [dropdownTab, setDropdownTab] = useState<"notifs" | "activities">("notifs");
  const [activePopup, setActivePopup] = useState<NotificationItem | null>(null);

  const cacheKey = buildScopedCacheKey("student-dashboard", profile?.id);

  const applyPayload = useCallback((payload: DashboardCachePayload) => {
    setStats(hydrateStats(payload.stats));
    setActivities(hydrateActivities(payload.activities));
    setTotalProgress(payload.totalProgress);
    setNotifications(payload.notifications);
    setNotifCount(payload.notifCount);
    setRecentCourses(payload.recentCourses);
    setDevices(payload.devices);
  }, []);

  const fetchDashboardData = useCallback(
    async (showSpinner: boolean) => {
      if (!profile?.id) {
        setLoading(false);
        return;
      }

      if (showSpinner) {
        setLoading(true);
      }

      try {
        let sessions: SessionRow[] | null = null;

        try {
          const { data, error } = await supabase
            .from("student_sessions")
            .select("created_at, duration_minutes")
            .eq("student_id", profile.id);

          if (!error) {
            sessions = (data as SessionRow[] | null) || null;
          }
        } catch {
          sessions = null;
        }

        const [{ data: enrollments }, { data: realProgress }, { data: notifs }, { data: quizAttempts }, { data: userDevices }] =
          await Promise.all([
            supabase
              .from("enrollments")
              .select("progress_percent, course_id, last_accessed_at, course:courses(title, thumbnail_url)")
              .eq("student_id", profile.id)
              .order("last_accessed_at", { ascending: false }),
            supabase
              .from("student_course_progress")
              .select("course_id, completed_contents, total_contents")
              .eq("student_id", profile.id),
            supabase
              .from("notifications")
              .select("id, title_ar, body_ar, is_read, created_at, type, metadata, user_id")
              .or(`user_id.eq.${profile.id},user_id.is.null`)
              .order("created_at", { ascending: false })
              .limit(10),
            supabase
              .from("quiz_attempts")
              .select("submitted_at, quiz:quizzes(title)")
              .eq("student_id", profile.id)
              .order("submitted_at", { ascending: false })
              .limit(5),
            supabase
              .from("user_devices")
              .select("id, device_id, device_name, last_seen")
              .eq("user_id", profile.id)
              .order("last_seen", { ascending: false }),
          ]);

        let totalCompleted = 0;
        let totalPossible = 0;
        if (realProgress && enrollments) {
          const enrolledCourseIds = new Set(((enrollments as EnrollmentRow[]) || []).map((item) => item.course_id));
          ((realProgress as ProgressRow[]) || []).forEach((progressRow) => {
            if (enrolledCourseIds.has(progressRow.course_id)) {
              totalCompleted += progressRow.completed_contents || 0;
              totalPossible += progressRow.total_contents || 0;
            }
          });
        }

        const globalProgress = totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;

        const totalMins = sessions?.reduce((sum, session) => sum + (session.duration_minutes || 0), 0) || 0;
        const hours = Math.floor(totalMins / 60);
        const mins = Math.round(totalMins % 60);
        const timeStr = hours > 0 ? `${hours}س ${mins}د` : `${mins}د`;

        let streakCount = 0;
        if (sessions && sessions.length > 0) {
          const activeDays = Array.from(new Set(sessions.map((session) => new Date(session.created_at).toDateString()))).sort(
            (first, second) => new Date(second).getTime() - new Date(first).getTime()
          );

          const today = new Date().toDateString();
          const yesterday = new Date(Date.now() - 86_400_000).toDateString();
          const current = activeDays[0] === today ? today : activeDays[0] === yesterday ? yesterday : null;

          if (current) {
            streakCount = 1;
            for (let index = 1; index < activeDays.length; index += 1) {
              const prevDate = new Date(activeDays[index - 1]);
              const currentDate = new Date(activeDays[index]);
              const diffDays = (prevDate.getTime() - currentDate.getTime()) / (1000 * 3600 * 24);

              if (diffDays <= 1.1) {
                streakCount += 1;
              } else {
                break;
              }
            }
          }
        }

        const normalizedEnrollments = (enrollments as EnrollmentRow[] | null) || [];
        const nextStats: SerializableStatItem[] = normalizedEnrollments.length
          ? [
              {
                label: "الدورات النشطة",
                value: normalizedEnrollments.filter((item) => (item.progress_percent || 0) < 100).length.toString(),
                icon: "book-open",
                color: "text-[var(--primary)]",
                bg: "bg-[var(--primary-soft)]",
              },
              { label: "وقت الدراسة", value: timeStr, icon: "clock", color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
              { label: "سلسلة التعلم", value: streakCount.toString(), icon: "flame", color: "text-rose-400", bg: "bg-rose-500/10" },
              {
                label: "الشهادات",
                value: normalizedEnrollments.filter((item) => (item.progress_percent || 0) === 100).length.toString(),
                icon: "award",
                color: "text-emerald-400",
                bg: "bg-emerald-500/10",
              },
            ]
          : [
              { label: "الدورات النشطة", value: "0", icon: "book-open", color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
              { label: "وقت الدراسة", value: timeStr, icon: "clock", color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
              { label: "سلسلة التعلم", value: streakCount.toString(), icon: "flame", color: "text-rose-400", bg: "bg-rose-500/10" },
              { label: "الشهادات", value: "0", icon: "award", color: "text-emerald-400", bg: "bg-emerald-500/10" },
            ];

        const rawNotifs = (notifs as NotificationItem[] | null) || [];
        const normalizedNotifications = rawNotifs.filter((n) => {
          if (!n.user_id) {
            if (n.type !== "announcement") return false;
            const metadata = n.metadata as any;
            if (metadata?.audience === "all") return true;
            if (metadata?.audience === "grade" && metadata?.grade_level === profile.grade_level) return true;
            return false;
          }
          return true;
        });
        const normalizedActivities: SerializableActivityItem[] = ((quizAttempts as QuizAttemptRow[] | null) || []).map((attempt, index) => ({
          id: `${attempt.submitted_at || "unknown"}-${attempt.quiz?.title || "quiz"}-${index}`,
          title: `تم إكمال اختبار: ${attempt.quiz?.title || "اختبار تقييمي"}`,
          time: attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleDateString("ar-EG") : "...",
          icon: "check-circle",
          status: "completed",
        }));

        const popupAnnouncements = normalizedNotifications.filter(
          (n) => n.metadata?.is_popup && !localStorage.getItem(`manasa_popup_seen_${n.id}`)
        );
        if (popupAnnouncements.length > 0) {
          setActivePopup(popupAnnouncements[0]);
        }

        const payload: DashboardCachePayload = {
          stats: nextStats,
          activities: normalizedActivities,
          totalProgress: globalProgress,
          notifications: normalizedNotifications,
          notifCount: normalizedNotifications.filter((item) => !item.is_read).length,
          recentCourses: normalizedEnrollments.slice(0, 2).map((item) => item.course).filter((course): course is RecentCourse => Boolean(course)),
          devices: (userDevices as DeviceItem[] | null) || [],
        };

        applyPayload(payload);
        writeClientCache(cacheKey, payload);
      } catch (error) {
        console.error("Dashboard fetch error:", error);
      } finally {
        setLoading(false);
      }
    },
    [applyPayload, cacheKey, profile?.id, supabase]
  );

  useEffect(() => {
    const cached = readClientCache<DashboardCachePayload>(cacheKey, DASHBOARD_CACHE_TTL_MS);

    if (cached.data) {
      applyPayload(cached.data);
      setLoading(false);
    }

    void fetchDashboardData(!cached.data);

    if (!profile?.id) {
      return;
    }

    const scheduleRefresh = () => {
      clearClientCache(cacheKey);

      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = setTimeout(() => {
        void fetchDashboardData(false);
      }, 200);
    };

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [applyPayload, cacheKey, fetchDashboardData, profile?.id, supabase]);

  const removeDevice = async (deviceId: string) => {
    setIsDeletingDevice(deviceId);
    try {
      const { error } = await supabase.from("user_devices").delete().eq("id", deviceId);
      if (error) {
        throw error;
      }

      setDevices((current) => current.filter((device) => device.id !== deviceId));
      updateClientCache<DashboardCachePayload>(cacheKey, (current) =>
        current ? { ...current, devices: current.devices.filter((device) => device.id !== deviceId) } : current
      );
      toast.success("تم إزالة الجهاز بنجاح");
    } catch {
      toast.error("فشل في إزالة الجهاز");
    } finally {
      setIsDeletingDevice(null);
    }
  };

  const markAsRead = async (id: string) => {
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);

    setNotifications((current) => current.map((item) => (item.id === id ? { ...item, is_read: true } : item)));
    setNotifCount((current) => Math.max(0, current - 1));
    updateClientCache<DashboardCachePayload>(cacheKey, (current) => {
      if (!current) {
        return current;
      }

      const nextNotifications = current.notifications.map((item) => (item.id === id ? { ...item, is_read: true } : item));
      return {
        ...current,
        notifications: nextNotifications,
        notifCount: nextNotifications.filter((item) => !item.is_read).length,
      };
    });
  };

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
    <div className="space-y-6 pb-10 max-w-[1400px] mx-auto rtl" dir="rtl" style={{ fontFamily: "var(--font-geist-sans)" }}>
      <div className="relative h-44 bg-[var(--primary)] rounded-3xl p-6 shadow-2xl flex flex-col justify-between text-[var(--primary-foreground)]">
        <div className="absolute inset-0 bg-gradient-to-br from-black/10 to-transparent pointer-events-none rounded-3xl" />
        <div className="flex items-start justify-between w-full">
          <div className="text-right">
            <h2 className="text-xl md:text-2xl font-black">أهلًا بيك، {profile?.full_name?.split(" ")[0] || "بطلنا"}</h2>
            <p className="text-[13px] text-white/70 font-medium mt-1">جاهز لمغامرتنا النهارده؟</p>
          </div>

          <div className="relative">
            <button
              onClick={() => setShowNotifs(!showNotifs)}
              className="relative w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-all active:scale-95"
            >
              <Bell className="w-5 h-5 text-white" />
              {notifCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-[#412B94]">
                  {notifCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {showNotifs && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute left-0 mt-3 w-80 bg-[var(--card)] rounded-2xl shadow-2xl z-50 p-4 border-2 border-slate-200 dark:border-slate-800 text-slate-950 dark:text-white"
                >
                  <div className="flex items-center justify-between mb-4 gap-4 px-1">
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => setDropdownTab("notifs")}
                        className={cn(
                          "font-bold text-sm transition-all relative pb-1",
                          dropdownTab === "notifs" ? "text-[var(--primary)]" : "text-slate-400 hover:text-slate-200"
                        )}
                      >
                        التنبيهات
                        {dropdownTab === "notifs" && (
                          <motion.div layoutId="dropdownTab" className="absolute -bottom-1 inset-x-0 h-0.5 bg-[var(--primary)] rounded-full" />
                        )}
                      </button>
                      <button
                        onClick={() => setDropdownTab("activities")}
                        className={cn(
                          "font-bold text-sm transition-all relative pb-1",
                          dropdownTab === "activities" ? "text-[var(--primary)]" : "text-slate-400 hover:text-slate-200"
                        )}
                      >
                        النشاطات
                        {dropdownTab === "activities" && (
                          <motion.div layoutId="dropdownTab" className="absolute -bottom-1 inset-x-0 h-0.5 bg-[var(--primary)] rounded-full" />
                        )}
                      </button>
                    </div>
                    <button onClick={() => setShowNotifs(false)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[350px] overflow-y-auto no-scrollbar">
                    {dropdownTab === "notifs" ? (
                      notifications.length > 0 ? (
                        notifications.map((notification) => (
                          <div
                            key={notification.id}
                            onClick={() => markAsRead(notification.id)}
                            className={cn(
                              "text-[11px] p-3 rounded-xl border-r-2 transition-colors cursor-pointer text-right",
                              notification.is_read
                                ? "bg-slate-50 dark:bg-slate-800/50 border-slate-200 opacity-60"
                                : "bg-[#5136A8]/5 border-[#5136A8]"
                            )}
                          >
                            <p className="font-bold">{notification.title_ar || "إشعار جديد"}</p>
                            <p className="text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">{notification.body_ar}</p>
                            <span className="text-[8px] text-slate-300 mt-2 block">{new Date(notification.created_at).toLocaleTimeString("ar-EG")}</span>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-8">
                          <p className="text-[10px] text-slate-400 font-bold">لا توجد إشعارات جديدة</p>
                        </div>
                      )
                    ) : activities.length > 0 ? (
                      activities.map((activity) => (
                        <div
                          key={activity.id}
                          className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-right bg-slate-50/50 dark:bg-slate-800/30"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#5136A8]/10 text-[#5136A8] flex items-center justify-center shrink-0">
                            <activity.icon className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[11px] font-bold text-slate-950 dark:text-white truncate">{activity.title}</p>
                            <p className="text-[9px] font-black text-slate-500">{activity.time}</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8">
                        <p className="text-[10px] text-slate-400 font-bold">لا توجد نشاطات مؤخرًا</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-end justify-between w-full">
          <div className="flex flex-col text-right">
            <span className="text-[10px] text-white/50 uppercase tracking-widest font-bold">رصيدك الحالي بالمحفظة</span>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black tabular-nums">
                {profile?.wallet_balance?.toLocaleString("en-US", { minimumFractionDigits: 2 }) || "0.00"}
              </span>
              <span className="text-xs font-bold opacity-60">جنيه مصري</span>
            </div>
          </div>

          <Link href="/wallet">
            <button className="bg-[var(--primary-foreground)] text-[var(--primary)] px-6 py-2.5 rounded-xl font-bold text-sm shadow-xl hover:scale-105 active:scale-95 transition-all">
              شحن المحفظة
            </button>
          </Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="relative overflow-hidden bg-[var(--card)] rounded-[2.5rem] p-8 border-2 border-slate-200 dark:border-slate-800 shadow-2xl shadow-slate-200/50 dark:shadow-none group">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[var(--primary)]/20 to-transparent" />
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 text-right">
                <div className="flex items-center gap-3 justify-end">
                  <h3 className="font-black text-xl text-slate-950 dark:text-white tracking-tight">إنجازك الدراسي الكلي</h3>
                  <div className="w-10 h-10 rounded-2xl bg-[var(--primary-soft)] flex items-center justify-center text-[var(--primary)]">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-400 font-black">
                  يتم تحديث هذا المؤشر تلقائيًا بناءً على الدروس والاختبارات التي تنهيها
                </p>
              </div>
              <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-800/50 px-6 py-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                <div className="text-left">
                  <span className="text-3xl font-black text-[var(--primary)] tabular-nums" dir="ltr">
                    %{totalProgress}
                  </span>
                </div>
                <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-tight">المستوى الحالي</span>
              </div>
            </div>

            <div className="mt-8 relative h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-[2px]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${totalProgress}%` }}
                transition={{ duration: 1.5, ease: "circOut" }}
                className="absolute inset-y-0 right-0 bg-[var(--primary)] rounded-full shadow-[0_0_15px_rgba(var(--primary-rgb),0.4)]"
              />
            </div>
            <div className="flex justify-between mt-3 text-[10px] font-black text-slate-600 dark:text-slate-400 uppercase tracking-widest">
              <span>%100 الاحتراف</span>
              <span>البداية %0</span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat) => (
              <motion.div
                key={stat.label}
                whileHover={{ y: -4 }}
                className="bg-[var(--card)] p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-800 shadow-sm group flex flex-col items-center gap-2"
              >
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", stat.bg, stat.color)}>
                  <stat.icon className="w-5 h-5" />
                </div>
                <div className="text-center">
                  <p className="text-xl font-black text-slate-950 dark:text-white tabular-nums">{stat.value}</p>
                  <p className="text-[9px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest">{stat.label}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[var(--primary)] p-6 rounded-3xl text-[var(--primary-foreground)] space-y-4 shadow-xl text-right relative overflow-hidden">
            <div className="absolute inset-0 bg-black/20 pointer-events-none" />
            <h3 className="font-bold text-md flex items-center gap-2 justify-end relative z-10">
              تحفيز اليوم
              <Award className="w-5 h-5 opacity-80" />
            </h3>
            <p className="text-white/70 text-xs italic leading-relaxed">
              &quot;إن الطريق إلى القمة يتطلب صبرًا ومثابرة، وأنت الآن في منتصف هذا الطريق، لا تتوقف فالنهاية مذهلة.&quot;
            </p>
            <div className="pt-2">
              <span className="text-[10px] font-bold">- Mr. Ahmed Samara</span>
            </div>
          </div>

          <div className="bg-[var(--card)] p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="font-black text-slate-950 dark:text-white text-sm text-right">استكمال التعلم</h3>
            <div className="space-y-3">
              {recentCourses.length > 0 ? (
                recentCourses.map((course, index) => (
                  <Link key={`${course.title}-${index}`} href="/my-courses" className="block">
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-between group cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                      <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-[#5136A8] transition-colors" />
                      <div className="flex items-center gap-3 min-w-0 justify-end">
                        <span className="text-xs font-bold truncate pl-1">{course.title}</span>
                        <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-slate-100 relative">
                          <Image
                            src={course.thumbnail_url || "/placeholder.jpg"}
                            fill
                            sizes="32px"
                            className="object-cover"
                            alt={course.title || "صورة الكورس"}
                          />
                        </div>
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-[10px] text-slate-400 text-center py-4 font-bold">لا توجد دورات نشطة حاليًا</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConnectedDevicesPanel
        devices={devices}
        maxDevices={2}
        isDeletingDevice={isDeletingDevice}
        onRemove={removeDevice}
      />

      <AnimatePresence>
        {activePopup && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
              onClick={() => {
                localStorage.setItem(`manasa_popup_seen_${activePopup.id}`, "true");
                setActivePopup(null);
              }}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-[var(--card)] rounded-[2.5rem] p-8 border-2 border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-full h-1.5 bg-gradient-to-r from-[var(--primary)] to-amber-500" />
              
              <div className="flex items-center justify-between mb-8">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Sparkles className="w-8 h-8" />
                </div>
                <button
                  onClick={() => {
                    localStorage.setItem(`manasa_popup_seen_${activePopup.id}`, "true");
                    setActivePopup(null);
                  }}
                  className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="text-right space-y-4">
                <h2 className="text-2xl font-black text-slate-950 dark:text-white leading-tight">
                  {activePopup.title_ar}
                </h2>
                <div className="p-4 rounded-3xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {activePopup.body_ar}
                  </p>
                </div>
              </div>

              <div className="mt-8">
                <button
                  onClick={() => {
                    localStorage.setItem(`manasa_popup_seen_${activePopup.id}`, "true");
                    setActivePopup(null);
                  }}
                  className="w-full py-4 rounded-2xl bg-[var(--primary)] text-white font-black text-sm shadow-xl shadow-[var(--primary)]/20 hover:scale-[1.02] active:scale-95 transition-all"
                >
                  حسناً، فهمت
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
