import StudentDashboardClient from "@/components/dashboard/StudentDashboardClient";
import { createClient } from "@/lib/supabase/server";
import type { DashboardCachePayload } from "@/lib/dashboard-types";
import type { GradeLevel } from "@/types/database";
import { getLeaderboardData } from "@/lib/leaderboard-logic";

type SessionRow = {
  created_at: string;
  duration_minutes: number | null;
};

type RecentCourse = {
  title: string;
  thumbnail_url: string | null;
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

type NotificationRow = {
  id: string;
  title_ar: string | null;
  body_ar: string | null;
  is_read: boolean;
  created_at: string;
  type?: string;
  metadata?: {
    audience?: string;
    grade_level?: string | null;
    is_popup?: boolean;
  } | null;
  user_id?: string | null;
};

type DeviceItem = DashboardCachePayload["devices"][number];

async function getInitialDashboardData(): Promise<DashboardCachePayload | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  // Fire all queries in parallel to significantly reduce load time
  const [
    { data: profile },
    { data: sessionsData },
    { students: leaderboard, nextUpdateAt },
    { data: enrollments },
    { data: realProgress },
    { data: notifs },
    { data: quizAttempts },
    { data: userDevices }
  ] = await Promise.all([
    supabase.from("profiles").select("role, grade_level").eq("id", user.id).single(),
    supabase.from("student_sessions").select("created_at, duration_minutes").eq("student_id", user.id).order('created_at', { ascending: false }).limit(200), // Limit to last 200 sessions
    getLeaderboardData(),
    supabase.from("enrollments").select("progress_percent, course_id, last_accessed_at, course:courses(title, thumbnail_url)").eq("student_id", user.id).order("last_accessed_at", { ascending: false }).limit(50),
    supabase.from("student_course_progress").select("course_id, completed_contents, total_contents").eq("student_id", user.id).limit(50),
    supabase.from("notifications").select("id, title_ar, body_ar, is_read, created_at, type, metadata, user_id").or(`user_id.eq.${user.id},user_id.is.null`).order("created_at", { ascending: false }).limit(5),
    supabase.from("quiz_attempts").select("submitted_at, quiz:quizzes(title)").eq("student_id", user.id).order("submitted_at", { ascending: false }).limit(5),
    supabase.from("user_devices").select("id, device_id, device_name, last_seen").eq("user_id", user.id).order("last_seen", { ascending: false }).limit(10)
  ]);

  const gradeLevel = (profile?.grade_level as GradeLevel | null) ?? null;
  const sessions = (sessionsData as SessionRow[] | null) ?? null;

  const normalizedEnrollments = (enrollments as EnrollmentRow[] | null) ?? [];
  const normalizedProgress = (realProgress as ProgressRow[] | null) ?? [];
  const normalizedNotifications = ((notifs as NotificationRow[] | null) ?? []).filter((notification) => {
    if (notification.user_id) {
      return true;
    }

    if (notification.type !== "announcement") {
      return false;
    }

    const metadata = notification.metadata;
    if (metadata?.audience === "all") {
      return true;
    }

    return metadata?.audience === "grade" && metadata?.grade_level === gradeLevel;
  });

  let totalCompleted = 0;
  let totalPossible = 0;
  if (normalizedProgress.length > 0 && normalizedEnrollments.length > 0) {
    const enrolledCourseIds = new Set(normalizedEnrollments.map((item) => item.course_id));
    normalizedProgress.forEach((progressRow) => {
      if (enrolledCourseIds.has(progressRow.course_id)) {
        totalCompleted += progressRow.completed_contents ?? 0;
        totalPossible += progressRow.total_contents ?? 0;
      }
    });
  }

  const totalProgress =
    totalPossible > 0 ? Math.round((totalCompleted / totalPossible) * 100) : 0;

  const totalMinutes =
    sessions?.reduce((sum, session) => sum + (session.duration_minutes ?? 0), 0) ?? 0;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  const timeStr = hours > 0 ? `${hours}س ${minutes}د` : `${minutes}د`;

  let streakCount = 0;
  if (sessions && sessions.length > 0) {
    const activeDays = Array.from(
      new Set(sessions.map((session) => new Date(session.created_at).toDateString()))
    ).sort((first, second) => new Date(second).getTime() - new Date(first).getTime());

    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86_400_000).toDateString();
    const current =
      activeDays[0] === today ? today : activeDays[0] === yesterday ? yesterday : null;

    if (current) {
      streakCount = 1;
      for (let index = 1; index < activeDays.length; index += 1) {
        const prevDate = new Date(activeDays[index - 1]);
        const currentDate = new Date(activeDays[index]);
        const diffDays =
          (prevDate.getTime() - currentDate.getTime()) / (1000 * 3600 * 24);

        if (diffDays <= 1.1) {
          streakCount += 1;
        } else {
          break;
        }
      }
    }
  }

  const stats = normalizedEnrollments.length
    ? [
        {
          label: "الدورات النشطة",
          value: normalizedEnrollments
            .filter((item) => (item.progress_percent ?? 0) < 100)
            .length.toString(),
          icon: "book-open" as const,
          color: "text-[var(--primary)]",
          bg: "bg-[var(--primary-soft)]",
        },
        {
          label: "وقت الدراسة",
          value: timeStr,
          icon: "clock" as const,
          color: "text-[var(--primary)]",
          bg: "bg-[var(--primary-soft)]",
        },
        {
          label: "سلسلة التعلم",
          value: streakCount.toString(),
          icon: "flame" as const,
          color: "text-rose-400",
          bg: "bg-rose-500/10",
        },
        {
          label: "الشهادات",
          value: normalizedEnrollments
            .filter((item) => (item.progress_percent ?? 0) === 100)
            .length.toString(),
          icon: "award" as const,
          color: "text-emerald-400",
          bg: "bg-emerald-500/10",
        },
      ]
    : [
        {
          label: "الدورات النشطة",
          value: "0",
          icon: "book-open" as const,
          color: "text-[var(--primary)]",
          bg: "bg-[var(--primary-soft)]",
        },
        {
          label: "وقت الدراسة",
          value: timeStr,
          icon: "clock" as const,
          color: "text-[var(--primary)]",
          bg: "bg-[var(--primary-soft)]",
        },
        {
          label: "سلسلة التعلم",
          value: streakCount.toString(),
          icon: "flame" as const,
          color: "text-rose-400",
          bg: "bg-rose-500/10",
        },
        {
          label: "الشهادات",
          value: "0",
          icon: "award" as const,
          color: "text-emerald-400",
          bg: "bg-emerald-500/10",
        },
      ];

  const activities = ((quizAttempts as QuizAttemptRow[] | null) ?? []).map((attempt, index) => ({
    id: `${attempt.submitted_at || "unknown"}-${attempt.quiz?.title || "quiz"}-${index}`,
    title: `تم إكمال اختبار: ${attempt.quiz?.title || "اختبار تقييمي"}`,
    time: attempt.submitted_at
      ? new Date(attempt.submitted_at).toLocaleDateString("ar-EG")
      : "...",
    icon: "check-circle" as const,
    status: "completed",
  }));

  return {
    stats,
    activities,
    totalProgress,
    notifications: normalizedNotifications,
    notifCount: normalizedNotifications.filter((item) => !item.is_read).length,
    recentCourses: normalizedEnrollments
      .slice(0, 2)
      .map((item) => item.course)
      .filter((course): course is RecentCourse => Boolean(course)),
    devices: ((userDevices as DeviceItem[] | null) ?? []),
    leaderboard,
    nextUpdateAt,
  };
}

export default async function StudentDashboardPage() {
  // We keep this lightweight to allow instant client-side hydration from cache
  return <StudentDashboardClient initialData={null} />;
}
