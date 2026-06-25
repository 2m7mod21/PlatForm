"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { motion } from "framer-motion";
import Image from "next/image";
import { cn } from "@/lib/utils";
import {
  Users,
  Clock,
  Target,
  BookOpen,
  Award,
  Search,
  ChevronDown,
  ChevronUp,
  Activity,
  Star,
  CheckCircle2,
  BarChart2,
  Eye,
  Loader2,
  RefreshCw,
  GraduationCap,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getStudentProgressOverviewAdmin } from "@/app/actions/admin";

interface StudentStat {
  student_id: string;
  name: string;
  phone: string;
  parent_phone: string;
  grade_level: string;
  approval_status: string;
  registered_at: string;
  total_minutes: number;
  completed_lessons: number;
  total_quizzes: number;
  avg_quiz_score: number;
  best_quiz_score: number;
  last_active: string | null;
  last_login_at: string | null;
  avatar_url?: string | null;
}

type ProfileFallbackRow = {
  id: string;
  full_name_ar?: string | null;
  full_name?: string | null;
  phone?: string | null;
  parent_phone?: string | null;
  grade_level?: string | null;
  approval_status?: string | null;
  last_login_at?: string | null;
  created_at: string;
};

type LessonProgressFallbackRow = {
  student_id: string;
  completed_at: string | null;
};

type QuizAttemptFallbackRow = {
  student_id: string;
  total_score: number;
  quiz: { max_score?: number | null } | { max_score?: number | null }[] | null;
};

type StudentCourseProgress = {
  id: string;
  course_id: string;
  enrolled_at: string;
  completed_at: string | null;
  last_accessed_at: string | null;
  progress_percent: number;
  completed_contents: number;
  total_contents: number;
  course: {
    title: string | null;
    thumbnail_url: string | null;
    subject?: string | null;
    grade_level?: string | null;
  } | null;
};

type StudentQuizDetail = {
  id: string;
  title: string;
  total_score: number;
  score_pct: number;
  submitted_at: string | null;
  total_time_seconds?: number;
};

type StudentSession = {
  created_at: string;
  duration_minutes: number | null;
};

type StudentSummary = {
  totalLearningMinutes: number;
  totalCourses: number;
  activeCourses: number;
  completedCourses: number;
  totalCertificates: number;
  totalQuizAttempts: number;
  lastSessionAt: string | null;
};

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.07 } },
};

const item = {
  hidden: { y: 20, opacity: 0 },
  show: { y: 0, opacity: 1 },
};

function formatMinutes(mins: number | string | null | undefined) {
  const m = typeof mins === "string" ? parseFloat(mins) : mins;
  if (!m || isNaN(m) || m <= 0) return "0 د";
  if (m < 60) return `${Math.round(m)} د`;
  const hours = Math.floor(m / 60);
  const minutes = Math.round(m % 60);
  return minutes > 0 ? `${hours}س ${minutes}د` : `${hours}س`;
}

function ScoreBar({ score }: { score: number }) {
  const pct = Number.isNaN(score) ? 0 : Math.min(100, Math.max(0, score));
  const color = pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-rose-500";

  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden min-w-[60px]">
        <div className={cn("h-full rounded-full transition-all duration-700", color)} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn("text-[10px] font-black w-8 text-right", pct >= 80 ? "text-emerald-600" : pct >= 60 ? "text-amber-600" : "text-rose-600")}>
        {Math.round(pct)}%
      </span>
    </div>
  );
}

export default function AdminTrackingPage() {
  const supabase = createClient();
  const [students, setStudents] = React.useState<StudentStat[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<keyof StudentStat>("total_minutes");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [filterStatus, setFilterStatus] = React.useState<"all" | "active" | "inactive" | "most_active" | "least_active">("all");
  const [selectedStudent, setSelectedStudent] = React.useState<StudentStat | null>(null);
  const [quizDetails, setQuizDetails] = React.useState<StudentQuizDetail[]>([]);
  const [courseProgress, setCourseProgress] = React.useState<StudentCourseProgress[]>([]);
  const [studentSummary, setStudentSummary] = React.useState<StudentSummary | null>(null);
  const [courseSearch, setCourseSearch] = React.useState("");
  const [quizSearch, setQuizSearch] = React.useState("");
  const [sessionSearch, setSessionSearch] = React.useState("");
  const [sessions, setSessions] = React.useState<StudentSession[]>([]);
  const [loadingDetail, setLoadingDetail] = React.useState(false);

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("admin_student_stats" as never)
        .select("student_id, name, phone, parent_phone, grade_level, approval_status, registered_at, total_minutes, completed_lessons, total_quizzes, avg_quiz_score, best_quiz_score, last_active, last_login_at, avatar_url")
        .limit(100);

      if (error) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name, phone, parent_phone, grade_level, approval_status, last_login_at, created_at, avatar_url")
          .eq("role", "student");

        let sessionsData: Array<{ student_id: string; duration_minutes: number | null; created_at?: string }> = [];
        try {
          const { data: rawSessions } = await supabase.from("student_sessions").select("student_id, duration_minutes, created_at");
          sessionsData = rawSessions || [];
        } catch {
          sessionsData = [];
        }

        const { data: lessonProgress } = await supabase.from("lesson_progress").select("student_id, completed_at");
        const { data: rawQuizzes } = await supabase.from("quiz_attempts").select("student_id, total_score, quiz_id, quizzes(max_score)");
        const quizzesData = (rawQuizzes || []).map((q: any) => {
          const quizArr = Array.isArray(q.quizzes) ? q.quizzes : (q.quizzes ? [q.quizzes] : []);
          const maxScore = quizArr[0]?.max_score || 100;
          return {
            ...q,
            quiz: quizArr[0],
            score_pct: (q.total_score / maxScore) * 100,
          };
        });

        const mapped: StudentStat[] = ((profiles || []) as ProfileFallbackRow[]).map((profile) => {
          const profileId = profile.id;
          const studentSessions = sessionsData.filter((session) => session.student_id === profileId);
          const studentLessons = ((lessonProgress || []) as LessonProgressFallbackRow[]).filter(
            (lesson) => lesson.student_id === profileId && lesson.completed_at
          );
          const studentQuizzes = quizzesData.filter((attempt: any) => attempt.student_id === profileId);

          const avgScore = studentQuizzes.length
            ? studentQuizzes.reduce((sum: number, attempt: any) => {
                const quizObj = Array.isArray(attempt.quiz) ? attempt.quiz[0] : attempt.quiz;
                const maxScore = quizObj?.max_score || 100;
                return sum + ((attempt.total_score || 0) / maxScore) * 100;
              }, 0) / studentQuizzes.length
            : 0;

          const bestScore = studentQuizzes.length
            ? Math.max(
                ...studentQuizzes.map((attempt: any) => {
                  const quizObj = Array.isArray(attempt.quiz) ? attempt.quiz[0] : attempt.quiz;
                  const maxScore = quizObj?.max_score || 100;
                  return ((attempt.total_score || 0) / maxScore) * 100;
                })
              )
            : 0;

          return {
            student_id: profileId,
            name: profile.full_name || "غير محدد",
            phone: profile.phone || "",
            parent_phone: profile.parent_phone || "",
            grade_level: profile.grade_level || "غير محدد",
            approval_status: profile.approval_status || "pending_verification",
            registered_at: profile.created_at,
            total_minutes: studentSessions.reduce((sum, session) => {
              const mins = session.duration_minutes || 0;
              return mins >= 15 ? sum + mins : sum;
            }, 0),
            completed_lessons: studentLessons.length,
            total_quizzes: studentQuizzes.length,
            avg_quiz_score: avgScore,
            best_quiz_score: bestScore,
            last_active: null,
            last_login_at: profile.last_login_at || null,
          };
        });

        setStudents(mapped);
      } else {
        setStudents((data as StudentStat[]) || []);
      }
    } catch (error) {
      console.error("Error fetching tracking data:", error);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  React.useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("admin-tracking-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "lesson_progress" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "quiz_attempts" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "student_sessions" }, fetchData)
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles", filter: "role=eq.student" }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchData, supabase]);

  const fetchStudentDetail = async (studentId: string) => {
    setLoadingDetail(true);
    setQuizDetails([]);
    setCourseProgress([]);
    setStudentSummary(null);
    setSessions([]);

    try {
      const result = await getStudentProgressOverviewAdmin(studentId);

      if (!result.success) {
        console.error("Student overview fetch failed:", result.error);
        return;
      }

      setQuizDetails((result.quizDetails as StudentQuizDetail[]) || []);
      setCourseProgress((result.courseProgress as StudentCourseProgress[]) || []);
      setStudentSummary((result.summary as StudentSummary) || null);
      setSessions((result.sessions as StudentSession[]) || []);
    } catch (error) {
      console.error("Error fetching student detail:", error);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSort = (column: keyof StudentStat) => {
    if (sortBy === column) {
      setSortDir((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }

    setSortBy(column);
    setSortDir("desc");
  };

  const filtered = React.useMemo(() => {
    const normalizedSearch = search.toLowerCase();

    let list = students.filter((student) => {
      const matchesSearch =
        !normalizedSearch ||
        student.name.toLowerCase().includes(normalizedSearch) ||
        student.phone.includes(normalizedSearch);
      return matchesSearch;
    });

    const calculateScore = (s: StudentStat) => {
      const timeWeight = (s.total_minutes || 0) * 0.5;
      const lessonWeight = (s.completed_lessons || 0) * 10;
      const quizWeight = (s.avg_quiz_score || 0) * 0.4;
      const countQuizWeight = (s.total_quizzes || 0) * 5;
      return timeWeight + lessonWeight + quizWeight + countQuizWeight;
    };

    if (filterStatus === "most_active") {
      list = [...list].sort((a, b) => calculateScore(b) - calculateScore(a));
    } else if (filterStatus === "least_active") {
      list = [...list].sort((a, b) => calculateScore(a) - calculateScore(b));
    } else if (filterStatus === "active") {
      list = list.filter((s) => {
        if (!s.last_active) return false;
        return new Date(s.last_active).toDateString() === new Date().toDateString();
      });
    } else if (filterStatus === "inactive") {
      list = list.filter((s) => {
        if (!s.last_active) return true;
        const diff = Date.now() - new Date(s.last_active).getTime();
        return diff > 1000 * 60 * 60 * 24; // 24h
      });
    }

    list.sort((first, second) => {
      const firstValue = first[sortBy] ?? 0;
      const secondValue = second[sortBy] ?? 0;
      const comparison =
        typeof firstValue === "string"
          ? String(firstValue).localeCompare(String(secondValue))
          : Number(firstValue) - Number(secondValue);

      return sortDir === "asc" ? comparison : -comparison;
    });

    return list;
  }, [filterStatus, search, sortBy, sortDir, students]);

  const totalMinutes = Array.isArray(students) ? students.reduce((sum, student) => sum + (Number(student.total_minutes) || 0), 0) : 0;
  const studentsWithQuizzes = students.filter(s => s.total_quizzes > 0);
  const averageScore = studentsWithQuizzes.length 
    ? studentsWithQuizzes.reduce((sum, student) => sum + student.avg_quiz_score, 0) / studentsWithQuizzes.length 
    : 0;
  const activeToday = students.filter((student) => {
    if (!student.last_active) return false;
    return new Date(student.last_active).toDateString() === new Date().toDateString();
  }).length;

  const SortIcon = ({ column }: { column: keyof StudentStat }) =>
    sortBy === column ? (sortDir === "asc" ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : <ChevronDown className="w-3 h-3 opacity-30" />;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="w-14 h-14 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-500 font-bold animate-pulse">جاري تحميل بيانات الطلاب...</p>
      </div>
    );
  }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 pb-16 rtl" dir="rtl">
      <motion.div variants={item} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">متابعة تقدم الطلاب</h1>
          <p className="text-slate-500 font-medium mt-1">مراقبة فعلية للكورسات والاختبارات ووقت التعلم لكل طالب</p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={fetchData} variant="outline" className="flex items-center gap-2 rounded-xl font-bold text-sm h-12">
            <RefreshCw className="w-4 h-4" />
            تحديث البيانات
          </Button>
        </div>
      </motion.div>

      <motion.div variants={item} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: "إجمالي الطلاب", value: students.length.toString(), icon: Users, color: "text-primary", bg: "bg-primary" },
          { label: "وقت التعلم الكلي", value: formatMinutes(totalMinutes), icon: Clock, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
          { label: "متوسط الدرجات", value: `${Math.round(averageScore)}%`, icon: Target, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
          { label: "نشط اليوم", value: activeToday.toString(), icon: Activity, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
        ].map((stat) => (
          <div key={stat.label} className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4">
            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0", stat.bg)}>
              <stat.icon className={cn("w-7 h-7", stat.color)} />
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-slate-900 dark:text-white">{stat.value}</p>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
            </div>
          </div>
        ))}
      </motion.div>

      <motion.div variants={item} className="flex flex-col gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="ابحث باسم الطالب أو رقم الهاتف..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full pr-11 pl-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary/30 text-right"
          />
        </div>
        <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl h-12 w-full flex items-center overflow-x-auto no-scrollbar">
          {[
            { id: "all", label: "الكل" },
            { id: "most_active", label: "الأكثر نشاطاً 🔥", color: "text-emerald-600" },
            { id: "least_active", label: "الخاملين ⚠️", color: "text-rose-600" },
            { id: "active", label: "متصل اليوم" },
            { id: "inactive", label: "غير متصل" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id as any)}
              className={cn(
                "flex-1 px-4 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap",
                filterStatus === tab.id 
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm" 
                  : cn("text-slate-500 hover:text-slate-700 dark:hover:text-slate-300", tab.color)
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </motion.div>

      <motion.div variants={item} className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm text-right" dir="rtl">
            <thead className="bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-6 py-4 font-black text-slate-500 text-xs uppercase tracking-widest">الطالب</th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest">الصف</th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest cursor-pointer" onClick={() => handleSort("total_minutes")}>
                  <span className="flex items-center gap-1 justify-end">وقت المنصة <SortIcon column="total_minutes" /></span>
                </th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest cursor-pointer" onClick={() => handleSort("completed_lessons")}>
                  <span className="flex items-center gap-1 justify-end">دروس مكتملة <SortIcon column="completed_lessons" /></span>
                </th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest cursor-pointer" onClick={() => handleSort("avg_quiz_score")}>
                  <span className="flex items-center gap-1 justify-end">متوسط الدرجات <SortIcon column="avg_quiz_score" /></span>
                </th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest">أفضل نتيجة</th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest">الحالة</th>
                <th className="px-4 py-4 font-black text-slate-500 text-xs uppercase tracking-widest text-center">تفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center gap-3 opacity-40">
                      <Users className="w-12 h-12 text-slate-400" />
                      <p className="font-bold text-slate-500">لا يوجد طلاب مطابقون للبحث</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((student, index) => (
                  <motion.tr
                    key={student.student_id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.03 }}
                    className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-blue-500 flex items-center justify-center text-white font-black text-sm flex-shrink-0 overflow-hidden relative">
                          {student.avatar_url ? (
                            <Image
                              src={student.avatar_url}
                              alt={student.name}
                              fill
                              sizes="40px"
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            (student.name || "?")[0]
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-slate-900 dark:text-white leading-tight">{student.name}</p>
                            {/* Activity Badges */}
                            {(() => {
                              const getScore = (s: StudentStat) => {
                                return (s.total_minutes || 0) * 0.5 + (s.completed_lessons || 0) * 10 + (s.avg_quiz_score || 0) * 0.4 + (s.total_quizzes || 0) * 5;
                              };
                              const sortedByScore = [...students].sort((a, b) => getScore(b) - getScore(a));
                              const top3Ids = sortedByScore.slice(0, 3).map(s => s.student_id);
                              const bottom3Ids = [...sortedByScore].reverse().slice(0, 3).filter(s => getScore(s) < 20).map(s => s.student_id);
                              
                              if (top3Ids.includes(student.student_id) && getScore(student) > 0) {
                                return <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 text-[8px] font-black flex items-center gap-0.5 whitespace-nowrap"><Star className="w-2.5 h-2.5 fill-current" /> نشط جداً</span>;
                              }
                              if (bottom3Ids.includes(student.student_id)) {
                                return <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-600 text-[8px] font-black flex items-center gap-0.5 whitespace-nowrap"><AlertCircle className="w-2.5 h-2.5" /> خمول</span>;
                              }
                              return null;
                            })()}
                          </div>
                          <p className="text-xs text-slate-400 font-mono">{student.phone}</p>
                          {student.parent_phone ? (
                            <p className="text-[11px] text-slate-400 font-bold">ولي الأمر: {student.parent_phone}</p>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-3 py-1 rounded-lg text-xs font-bold">
                        {student.grade_level}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        <span className="font-black text-slate-900 dark:text-white">{formatMinutes(student.total_minutes)}</span>
                        <Clock className="w-3.5 h-3.5 text-blue-500" />
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        <span className="font-black text-slate-900 dark:text-white">{student.completed_lessons}</span>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      </div>
                    </td>
                    <td className="px-4 py-4 min-w-[140px]">
                      {student.total_quizzes > 0 ? <ScoreBar score={student.avg_quiz_score} /> : <span className="text-xs text-slate-400 font-bold">لا توجد اختبارات</span>}
                    </td>
                    <td className="px-4 py-4">
                      {student.total_quizzes > 0 ? (
                        <span className={cn("font-black text-sm", student.best_quiz_score >= 80 ? "text-emerald-600" : student.best_quiz_score >= 60 ? "text-amber-600" : "text-rose-600")}>
                          {Math.round(student.best_quiz_score)}%
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "px-3 py-1 rounded-full text-xs font-black",
                          (student.approval_status === "approved" || student.approval_status === "approved")
                            ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400"
                            : (student.approval_status === "pending" || student.approval_status === "pending")
                              ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400"
                              : "bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400"
                        )}
                      >
                        {(student.approval_status === "approved" || student.approval_status === "approved") ? "مفعل" : (student.approval_status === "pending" || student.approval_status === "pending") ? "قيد المراجعة" : "معلق"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <button
                        onClick={() => {
                          setSelectedStudent(student);
                          void fetchStudentDetail(student.student_id);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary text-xs font-black hover:opacity-80 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        تفاصيل
                      </button>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile View */}
        <div className="md:hidden flex flex-col divide-y divide-slate-100 dark:divide-slate-800/50">
          {filtered.length === 0 ? (
             <div className="py-12 text-center text-slate-500 text-sm font-bold">لا يوجد طلاب مطابقون</div>
          ) : (
            filtered.map((student) => (
              <div key={student.student_id} className="p-4 space-y-4 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                     <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-blue-500 flex items-center justify-center text-white font-black text-sm flex-shrink-0 overflow-hidden relative">
                         {student.avatar_url ? (
                           <Image src={student.avatar_url} alt={student.name} fill sizes="40px" className="object-cover" unoptimized />
                         ) : (
                           (student.name || "?")[0]
                         )}
                     </div>
                     <div>
                       <p className="font-bold text-sm text-slate-900 dark:text-white leading-tight">{student.name}</p>
                       <p className="text-[10px] text-slate-400 font-mono">{student.phone}</p>
                     </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedStudent(student);
                      void fetchStudentDetail(student.student_id);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary hover:bg-primary hover:text-white transition-colors"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="grid grid-cols-2 gap-2 mt-2">
                   <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2 flex items-center gap-2">
                     <Clock className="w-3.5 h-3.5 text-blue-500" />
                     <div>
                       <p className="text-[9px] text-slate-400 font-bold uppercase leading-tight">وقت التعلم</p>
                       <p className="font-black text-xs text-slate-900 dark:text-white">{formatMinutes(student.total_minutes)}</p>
                     </div>
                   </div>
                   <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2 flex items-center gap-2">
                     <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                     <div>
                       <p className="text-[9px] text-slate-400 font-bold uppercase leading-tight">دروس مكتملة</p>
                       <p className="font-black text-xs text-slate-900 dark:text-white">{student.completed_lessons}</p>
                     </div>
                   </div>
                </div>
                
                <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-900/50 rounded-lg p-2 px-3">
                   <div className="flex-1">
                     <p className="text-[9px] text-slate-400 font-bold uppercase mb-1">متوسط الاختبارات</p>
                     {student.total_quizzes > 0 ? <ScoreBar score={student.avg_quiz_score} /> : <span className="text-[10px] text-slate-400 font-bold">بدون</span>}
                   </div>
                   <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-3" />
                   <div className="text-left whitespace-nowrap">
                     <p className="text-[9px] text-slate-400 font-bold uppercase mb-0.5">الحالة</p>
                     <span className={cn(
                        "text-[10px] font-black",
                        (student.approval_status === "approved" || student.approval_status === "approved") ? "text-emerald-600" : (student.approval_status === "pending" || student.approval_status === "pending") ? "text-amber-600" : "text-rose-600"
                     )}>
                        {(student.approval_status === "approved" || student.approval_status === "approved") ? "مفعل" : (student.approval_status === "pending" || student.approval_status === "pending") ? "مراجعة" : "معلق"}
                     </span>
                   </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-3 border-t border-slate-50 dark:border-slate-800 flex items-center justify-between">
          <p className="text-xs font-bold text-slate-400">
            إجمالي: <span className="text-slate-700 dark:text-slate-300">{filtered.length}</span> طالب
          </p>
          <p className="text-xs font-bold text-slate-400">آخر تحديث: {new Date().toLocaleTimeString("ar-EG")}</p>
        </div>
      </motion.div>

      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setSelectedStudent(null)}>
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(event) => event.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            dir="rtl"
          >
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center text-white text-2xl font-black shadow-lg shadow-primary/20 overflow-hidden relative">
                  {selectedStudent.avatar_url ? (
                    <Image
                      src={selectedStudent.avatar_url}
                      alt={selectedStudent.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    (selectedStudent.name || "?")[0]
                  )}
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 dark:text-white">{selectedStudent.name}</h2>
                  <p className="text-sm text-slate-400 font-mono">{selectedStudent.phone}</p>
                  {selectedStudent.parent_phone ? (
                    <p className="text-xs text-slate-400 font-bold">هاتف ولي الأمر: {selectedStudent.parent_phone}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => setSelectedStudent(null)} className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white font-black text-lg transition-colors">
                  ×
                </button>
              </div>
            </div>

            <div className="p-6 grid grid-cols-2 md:grid-cols-3 gap-4">
              {[
                { label: "وقت التعلم", value: formatMinutes(studentSummary?.totalLearningMinutes ?? selectedStudent.total_minutes), icon: Clock, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
                { label: "دروس مكتملة", value: selectedStudent.completed_lessons.toString(), icon: BookOpen, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
                { label: "متوسط الدرجات", value: `${Math.round(selectedStudent.avg_quiz_score)}%`, icon: Target, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
                { label: "اختبارات أداها", value: `${studentSummary?.totalQuizAttempts ?? selectedStudent.total_quizzes}`, icon: Award, color: "text-primary", bg: "bg-primary" },
                { label: "الكورسات النشطة", value: `${studentSummary?.activeCourses ?? 0}`, icon: Activity, color: "text-indigo-600", bg: "bg-indigo-50 dark:bg-indigo-900/20" },
                { label: "الشهادات", value: `${studentSummary?.totalCertificates ?? 0}`, icon: Star, color: "text-rose-600", bg: "bg-rose-50 dark:bg-rose-900/20" },
              ].map((stat) => (
                <div key={stat.label} className={cn("rounded-2xl p-4 flex items-center gap-3", stat.bg)}>
                  <stat.icon className={cn("w-5 h-5 flex-shrink-0", stat.color)} />
                  <div>
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{stat.label}</p>
                    <p className={cn("text-xl font-black", stat.color)}>{stat.value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">إجمالي الكورسات</p>
                  <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{studentSummary?.totalCourses ?? 0}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">كورسات مكتملة</p>
                  <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{studentSummary?.completedCourses ?? 0}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">آخر جلسة</p>
                  <p className="mt-2 text-sm font-black text-slate-900 dark:text-white">
                    {studentSummary?.lastSessionAt ? new Date(studentSummary.lastSessionAt).toLocaleString("ar-EG") : "لا توجد"}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 text-right md:col-span-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">آخر تسجيل دخول</p>
                  <p className="mt-2 text-sm font-black text-slate-900 dark:text-white">
                    {selectedStudent.last_login_at ? new Date(selectedStudent.last_login_at).toLocaleString("ar-EG") : "لا توجد بيانات"}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-8">
              {/* Courses Section */}
              <section>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-emerald-500" />
                    الكورسات المشترك بها وتقدمها
                  </h3>
                  <div className="relative w-full sm:w-48">
                    <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="ابحث في الكورسات..." 
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      className="w-full pr-7 pl-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[10px] font-bold"
                    />
                  </div>
                </div>
                {loadingDetail ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                  </div>
                ) : courseProgress.filter(c => (c.course?.title || "").includes(courseSearch)).length === 0 ? (
                  <p className="text-center py-6 text-slate-400 text-sm font-bold bg-slate-50 dark:bg-slate-800/50 rounded-2xl">لا توجد نتائج</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {courseProgress.filter(c => (c.course?.title || "").includes(courseSearch)).map((course) => (
                      <div key={course.id} className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div className="text-right min-w-0 flex-1">
                            <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{course.course?.title || "دورة غير معروفة"}</p>
                            <p className="text-[10px] font-bold text-slate-400 mt-1">{course.course?.subject || "بدون مادة"}</p>
                          </div>
                          <span className="text-xs font-black text-primary">{course.progress_percent || 0}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${course.progress_percent || 0}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Quizzes Section */}
              <section>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-indigo-500" />
                    نتائج الاختبارات
                  </h3>
                  <div className="relative w-full sm:w-48">
                    <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="ابحث في الاختبارات..." 
                      value={quizSearch}
                      onChange={(e) => setQuizSearch(e.target.value)}
                      className="w-full pr-7 pl-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[10px] font-bold"
                    />
                  </div>
                </div>
                {loadingDetail ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                  </div>
                ) : quizDetails.filter(q => (q.title || "").includes(quizSearch)).length === 0 ? (
                  <p className="text-center py-6 text-slate-400 text-sm font-bold bg-slate-50 dark:bg-slate-800/50 rounded-2xl">لا توجد نتائج</p>
                ) : (
                  <div className="space-y-3">
                    {quizDetails.filter(q => (q.title || "").includes(quizSearch)).map((quiz) => (
                      <div key={quiz.id} className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 rounded-2xl px-4 py-3 border border-slate-100 dark:border-slate-800 gap-4">
                        <div className="text-right min-w-[150px]">
                          <p className="font-bold text-slate-900 dark:text-white text-xs">{quiz.title}</p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            {quiz.total_score} نقطة • {quiz.submitted_at ? new Date(quiz.submitted_at).toLocaleDateString("ar-EG") : "..."}
                          </p>
                        </div>
                        <div className="flex-1 max-w-[180px]">
                          <ScoreBar score={quiz.score_pct} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Sessions Log */}
              <section>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-5 h-5 text-blue-500" />
                    جلسات التعلم
                  </h3>
                  <div className="relative w-full sm:w-48">
                    <Search className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="ابحث بالتاريخ..." 
                      value={sessionSearch}
                      onChange={(e) => setSessionSearch(e.target.value)}
                      className="w-full pr-7 pl-3 py-1.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[10px] font-bold"
                    />
                  </div>
                </div>
                {loadingDetail ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                  </div>
                ) : sessions.filter(s => new Date(s.created_at).toLocaleDateString("ar-EG").includes(sessionSearch)).length === 0 ? (
                  <div className="text-center py-8 bg-slate-50 dark:bg-slate-800/50 rounded-2xl">
                    <p className="text-slate-400 font-bold text-sm">لا توجد نتائج</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {sessions.filter(s => new Date(s.created_at).toLocaleDateString("ar-EG").includes(sessionSearch)).slice(0, 24).map((session, index) => (
                      <div key={`${session.created_at}-${index}`} className="flex flex-col items-center bg-slate-50 dark:bg-slate-800/50 rounded-2xl px-3 py-2 border border-slate-100 dark:border-slate-800 gap-1 shadow-sm">
                        <span className="text-[10px] font-black text-blue-600">{formatMinutes(session.duration_minutes || 0)}</span>
                        <span className="text-[9px] text-slate-400 font-bold">{new Date(session.created_at).toLocaleDateString("ar-EG")}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
