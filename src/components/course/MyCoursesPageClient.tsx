"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import {
  BookOpen,
  PlayCircle,
  CheckCircle2,
  Sparkles,
  Layout,
  ArrowRight,
  TrendingUp,
  Search,
  Star,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildScopedCacheKey, readClientCache, updateClientCache, writeClientCache } from "@/lib/client-cache";
import type { EnrolledCourse, MyCoursesCachePayload } from "@/lib/student-course-types";

const MY_COURSES_CACHE_TTL_MS = 30_000;

type ProgressRow = {
  course_id: string;
  completed_contents: number | null;
  total_contents: number | null;
};

type EnrollmentRow = Omit<EnrolledCourse, "completed_contents" | "total_contents">;

type CourseFilter = "all" | "active" | "completed";

type MyCoursesPageClientProps = {
  initialData?: MyCoursesCachePayload | null;
};

export default function MyCoursesPageClient({
  initialData = null,
}: MyCoursesPageClientProps) {
  const { isInitialized, isLoading: authLoading, user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [supabase] = useState(() => createClient());

  const [courses, setCourses] = useState<EnrolledCourse[]>(initialData?.courses ?? []);
  const [loading, setLoading] = useState(!initialData);
  const [filter, setFilter] = useState<CourseFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const cacheKey = buildScopedCacheKey("student-my-courses-simplified", user?.id);

  const applyPayload = useCallback((payload: MyCoursesCachePayload) => {
    setCourses(payload.courses);
  }, []);

  const fetchMyCourses = useCallback(
    async (showSpinner: boolean) => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        setCourses([]);
        setLoading(false);
        return;
      }
      if (showSpinner) setLoading(true);

      try {
        const [enrollmentsResult, progressResult] = await Promise.all([
          supabase
            .from("enrollments")
            .select("course_id, progress_percent, enrolled_at, completed_at, course:courses(id, title, grade_level, thumbnail_url)")
            .eq("student_id", authUser.id)
            .order("enrolled_at", { ascending: false }),
          supabase
            .from("student_course_progress")
            .select("course_id, completed_contents, total_contents")
            .eq("student_id", authUser.id),
        ]);

        const { data: enrollments, error } = enrollmentsResult;
        if (error) throw error;

        const progressMap = new Map<string, { completed: number; total: number }>();
        ((progressResult.data as ProgressRow[] | null) || []).forEach((progressRow) => {
          progressMap.set(progressRow.course_id, {
            completed: progressRow.completed_contents || 0,
            total: progressRow.total_contents || 0,
          });
        });

        const normalizedCourses: EnrolledCourse[] = ((enrollments as EnrollmentRow[] | null) || []).map((item) => {
          const stats = progressMap.get(item.course_id);
          const total = stats?.total || 0;
          const completed = stats?.completed || 0;
          const calculatedProgress = total > 0 ? Math.round((completed / total) * 100) : 0;
          return {
            ...item,
            completed_contents: completed,
            total_contents: total,
            progress_percent: calculatedProgress,
          };
        });

        const payload = { courses: normalizedCourses };
        applyPayload(payload);
        writeClientCache(cacheKey, payload);
      } catch (error) {
        console.error("Enrollment fetch error:", error);
      } finally {
        setLoading(false);
      }
    },
    [applyPayload, cacheKey, supabase]
  );

  useEffect(() => {
    const cached = readClientCache<MyCoursesCachePayload>(cacheKey, MY_COURSES_CACHE_TTL_MS);
    if (cached.data) {
      applyPayload(cached.data);
      setLoading(false);
    } else if (initialData) {
      applyPayload(initialData);
      writeClientCache(cacheKey, initialData);
      setLoading(false);
    }
    void fetchMyCourses(!cached.data && !initialData);
  }, [applyPayload, cacheKey, fetchMyCourses, initialData]);

  const filteredCourses = useMemo(
    () =>
      courses.filter((item) => {
        const matchesSearch = item.course.title.toLowerCase().includes(searchQuery.toLowerCase());
        if (!matchesSearch) return false;
        if (filter === "active") return (item.progress_percent || 0) < 100;
        if (filter === "completed") return (item.progress_percent || 0) === 100;
        return true;
      }),
    [courses, filter, searchQuery]
  );

  if (loading || authLoading || !isInitialized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
        <div className="w-16 h-16 border-4 border-slate-100 border-t-[var(--primary)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-full px-4 md:px-8 space-y-10 pb-20 text-right rtl animate-in fade-in duration-500" dir="rtl">
      <div className="relative overflow-hidden bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 md:p-10 border border-slate-100 dark:border-slate-800">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-3 px-4 py-2 bg-[var(--primary)]/10 rounded-xl border border-[var(--primary)]/20 text-[var(--primary)] text-[10px] font-black uppercase tracking-[0.4em]">
              <Sparkles className="w-4 h-4" /> أكاديمية سامي التعليمية
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tighter">دوراتي التعليمية</h1>
          </div>
          <div className="flex flex-col items-end gap-1 pr-8 border-r-4 border-[var(--primary)] py-2">
            <div className="text-5xl font-black text-[var(--primary)] tabular-nums">{courses.length}</div>
            <div className="text-[11px] font-black text-slate-400 uppercase tracking-widest">دورة مسجلة</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white dark:bg-slate-900 p-5 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
        <div className="flex flex-wrap items-center gap-3 p-1.5 bg-slate-50 dark:bg-slate-950 rounded-[1.8rem] border border-slate-100 dark:border-slate-800 w-full md:w-auto">
          {[
            { id: "all" as CourseFilter, label: "كافة الدورات", icon: Layout },
            { id: "active" as CourseFilter, label: "قيد المذاكرة", icon: PlayCircle },
            { id: "completed" as CourseFilter, label: "تم الإنجاز", icon: CheckCircle2 },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "px-6 py-3 rounded-2xl font-black transition-all text-xs flex items-center gap-2",
                filter === tab.id
                  ? "bg-[var(--primary)] text-white shadow-xl shadow-[var(--primary)]/30"
                  : "text-slate-400 hover:text-[var(--primary)]"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-96 group">
          <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
          <input
            type="text"
            placeholder="ابحث في دوراتك..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-14 pl-14 pr-7 bg-slate-50 dark:bg-slate-950 rounded-[1.5rem] border-none font-black text-xs text-right outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
        <AnimatePresence mode="popLayout">
          {filteredCourses.map((item) => {
            const progress = item.progress_percent || 0;
            return (
              <motion.div
                key={item.course_id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="group relative flex flex-col h-full overflow-visible"
              >
                <div className="relative aspect-[16/11] overflow-hidden rounded-[1.8rem] shadow-[0_15px_40px_rgba(0,0,0,0.12)] z-10 transition-transform duration-500 group-hover:scale-[1.02]">
                  <Image src={item.course.thumbnail_url || "/placeholder-course.jpg"} alt={item.course.title} className="object-cover" fill sizes="(max-width: 768px) 100vw, 33vw" />
                  {progress === 100 && (
                    <div className="absolute top-4 right-4 bg-emerald-500 text-white text-[9px] font-black px-4 py-1.5 rounded-full flex items-center gap-2 shadow-2xl border-2 border-white/20">
                      <Star className="w-3 h-3 fill-white" /> بطل مكتمل
                    </div>
                  )}
                </div>

                <div className="mx-3 -mt-12 mb-4 p-6 flex flex-col flex-1 text-right bg-white dark:bg-slate-900 rounded-[2.2rem] shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-slate-100 dark:border-slate-800 relative z-20 transition-all duration-300 group-hover:-translate-y-2 group-hover:shadow-[0_20px_60px_rgba(99,102,241,0.15)] group-hover:border-indigo-500/20">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5 text-[9px] font-black text-slate-400 tabular-nums">
                      <TrendingUp className={cn("w-3 h-3", progress === 100 ? "text-indigo-500" : "text-[#18AEDD]")} /> %{progress}
                    </div>
                  </div>

                  <h3 className="font-black text-base text-slate-900 dark:text-white leading-tight min-h-[2.5rem] group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors mb-4 line-clamp-2">
                    {item.course.title}
                  </h3>

                  <div className="mb-5 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-black">
                      <span className="text-slate-400">إنجازك في الدورة</span>
                      <span className={cn("tabular-nums", progress === 100 ? "text-indigo-500" : "text-[#18AEDD]")}>%{progress}</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        className={cn("h-full shadow-[0_0_10px_rgba(0,0,0,0.1)]", progress === 100 ? "bg-gradient-to-l from-indigo-500 to-purple-500" : "bg-gradient-to-l from-[#18AEDD] to-indigo-400")}
                      />
                    </div>
                  </div>

                  <div className="w-full h-px bg-slate-50 dark:bg-slate-800 mb-5" />

                  <div className="space-y-4 flex-1">
                    <div className="p-4 bg-slate-50 dark:bg-slate-950 rounded-[1.5rem] flex items-center justify-between border border-slate-100 dark:border-slate-900">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", progress === 100 ? "bg-indigo-500/10 text-indigo-500" : "bg-[#18AEDD]/10 text-[#18AEDD]")}>
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">المحتوى التعليمي</p>
                          <p className="text-xs font-black text-slate-800 dark:text-white leading-none">{item.total_contents || 0} حصة</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6">
                    <Button
                      asChild
                      className={cn("w-full h-12 text-white font-black text-[11px] rounded-full shadow-lg transition-all active:scale-[0.98]", progress === 100 ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20" : "bg-[#18AEDD] hover:opacity-90 shadow-sky-500/20")}
                    >
                      <Link href={`/courses/${item.course_id}/learn`} className="flex items-center justify-center gap-3">
                        {progress > 0 ? (progress === 100 ? "مراجعة الدورة" : "استكمال المذاكرة") : "ابدأ الآن"}
                        <ArrowRight className="w-4 h-4 rotate-180" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
