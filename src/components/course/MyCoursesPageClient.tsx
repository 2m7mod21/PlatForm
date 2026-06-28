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
import { getMyCoursesDataAction } from "@/app/actions/my-courses";
import { buildScopedCacheKey, readClientCache, writeClientCache } from "@/lib/client-cache";
import type { EnrolledCourse, MyCoursesCachePayload } from "@/lib/student-course-types";

// SWR stale threshold (24 hours)
const MY_COURSES_SWR_TTL_MS = 24 * 60 * 60 * 1000;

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
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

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

        const payload = { 
          courses: normalizedCourses,
          fetchedAt: Date.now()
        };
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

  // SWR Strategy:
  // 1. On mount — show initialData from Redis immediately (zero loading state if data exists).
  // 2. If data is stale (> 5 min), trigger a background fetch from Supabase.
  // 3. Cache is explicitly invalidated on: admin adds/deletes course, student purchases course.
  useEffect(() => {
    if (initialData) {
      applyPayload(initialData);
      writeClientCache(cacheKey, initialData);
      setLoading(false);

      // SWR: check if server data is stale
      const ageMs = Date.now() - (initialData.fetchedAt || 0);
      if (ageMs > MY_COURSES_SWR_TTL_MS) {
        console.log("[SWR] My Courses data is stale, refreshing in background...");
        void fetchMyCourses(false);
      }
    } else {
      // No server data — try client cache
      const cached = readClientCache<MyCoursesCachePayload>(cacheKey, Infinity);
      if (cached.data) {
        applyPayload(cached.data);
        setLoading(false);
        // Always refresh in background if we fell back to client cache
        void fetchMyCourses(false);
      } else {
        // Truly no data — fetch with spinner
        void fetchMyCourses(true);
      }
    }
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
        <div className="w-16 h-16 border-4 border-[var(--border)] border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="w-full px-4 md:px-8 space-y-10 pb-20 text-right rtl animate-in fade-in duration-500" dir="rtl">
      <div className="relative overflow-hidden bg-card rounded-[2.5rem] p-6 md:p-8 border border-card-border shadow-card-shadow">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tighter">دوراتي التعليمية</h1>
          </div>
          <div className="flex flex-col items-end gap-0.5 pr-5 border-r-4 border-primary py-0.5">
            <div className="text-3xl font-black text-primary tabular-nums">{courses.length}</div>
            <div className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">دورة مسجلة</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-card p-5 rounded-[2.5rem] border border-card-border shadow-card-shadow">
        <div className="flex flex-wrap items-center gap-3 p-1.5 bg-[var(--muted)] rounded-[1.8rem] border border-[var(--border)] w-full md:w-auto">
          {[
            { id: "all" as CourseFilter, label: "كافة الدورات", icon: Layout },
            { id: "active" as CourseFilter, label: "قيد المذاكرة", icon: PlayCircle },
            { id: "completed" as CourseFilter, label: "تم الإنجاز", icon: CheckCircle2 },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={cn(
                "px-4 py-2 rounded-xl font-black transition-all text-[10px] flex items-center gap-1.5",
                filter === tab.id
                  ? "bg-primary text-white shadow-lg shadow-primary/20"
                  : "text-muted-foreground hover:text-primary"
              )}
            >
              <tab.icon className="w-3 h-3" />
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
            className="w-full h-10 pl-10 pr-5 bg-[var(--muted)] rounded-xl border border-[var(--border)] font-black text-[10px] text-[var(--foreground)] text-right outline-none focus:border-primary transition-colors placeholder:text-[var(--muted-foreground)]"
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
                layout={!isMobile}
                initial={isMobile ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={isMobile ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
                transition={isMobile ? { duration: 0 } : undefined}
                className="group relative flex flex-col h-full overflow-visible"
              >
                <div className="relative aspect-[16/11] overflow-hidden rounded-[1.8rem] shadow-[0_15px_40px_rgba(0,0,0,0.12)] z-10 transition-transform duration-500 md:group-hover:scale-[1.02]">
                  <Image
                    src={item.course.thumbnail_url || "/placeholder-course.jpg"}
                    alt={item.course.title}
                    className="object-cover"
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    quality={70}
                  />
                  {progress === 100 && (
                    <div className="absolute top-4 right-4 bg-emerald-500 text-white text-[9px] font-black px-4 py-1.5 rounded-full flex items-center gap-2 shadow-2xl border-2 border-white/20">
                      <Star className="w-3 h-3 fill-white" /> بطل مكتمل
                    </div>
                  )}
                </div>

                <div className="mx-3 -mt-12 mb-4 p-6 flex flex-col flex-1 text-right bg-card rounded-[2.2rem] shadow-card-shadow border border-card-border relative z-20 transition-all duration-300 md:group-hover:-translate-y-2 md:group-hover:shadow-xl md:group-hover:border-indigo-500/20">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5 text-[9px] font-black text-slate-400 tabular-nums">
                      <TrendingUp className={cn("w-3 h-3", progress === 100 ? "text-indigo-500" : "text-primary")} /> %{progress}
                    </div>
                  </div>

                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-black text-sm text-foreground leading-tight line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {item.course.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[9px] font-black text-slate-400 tabular-nums">
                      <BookOpen className="w-3 h-3" /> {item.total_contents || 0} حصة
                    </div>
                  </div>

                  <div className="mb-2 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-black">
                      <span className="text-slate-400">إنجازك في الدورة</span>
                      <span className={cn("tabular-nums", progress === 100 ? "text-indigo-500" : "text-primary")}>%{progress}</span>
                    </div>
                    <div className="w-full h-2 bg-[var(--muted)] rounded-full overflow-hidden">
                      <motion.div
                        initial={isMobile ? { width: `${progress}%` } : { width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={isMobile ? { duration: 0 } : undefined}
                        className={cn("h-full shadow-[0_0_10px_rgba(0,0,0,0.1)]", progress === 100 ? "bg-gradient-to-l from-indigo-500 to-purple-500" : "bg-gradient-to-l from-primary to-indigo-400")}
                      />
                    </div>
                  </div>

                  <div className="mt-2">
                    <Button
                      asChild
                      className={cn("w-full h-12 text-white font-black text-[11px] rounded-full shadow-lg transition-all active:scale-[0.98]", progress === 100 ? "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/20" : "bg-primary hover:opacity-90 shadow-sky-500/20")}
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
