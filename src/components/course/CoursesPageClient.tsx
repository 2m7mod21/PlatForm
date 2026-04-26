"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Search,
  Users,
  Sparkles,
  GraduationCap,
  Trophy,
  BookOpen,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import { buildScopedCacheKey, clearClientCache, readClientCache, writeClientCache } from "@/lib/client-cache";

const GRADES = ["الكل", "الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي"];
const COURSES_CACHE_TTL_MS = 45_000;

type EnrollmentCountRow = {
  count: number | null;
};

type CourseRow = {
  id: string;
  title: string;
  thumbnail_url: string | null;
  price: number;
  rating_avg: number | null;
  created_at: string;
  total_duration_seconds: number | null;
  status: string;
  grade_level: string;
  description: string | null;
  enrollments?: EnrollmentCountRow[] | null;
};

type CourseCard = Omit<CourseRow, "enrollments"> & {
  enrolled_count: number;
};

type CoursesCachePayload = {
  courses: CourseCard[];
};

export default function CoursesPageClient() {
  const { user, profile } = useAuth();
  const [supabase] = useState(() => createClient());
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [courses, setCourses] = useState<CourseCard[]>([]);
  const [selectedGrade, setSelectedGrade] = useState("الكل");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const requiredGrade = user ? profile?.grade_level || null : null;

  const cacheKey = buildScopedCacheKey("student-courses-simplified", user?.id);

  useEffect(() => {
    if (profile?.grade_level) {
      setSelectedGrade(profile.grade_level);
    }
  }, [profile?.grade_level]);

  const applyPayload = useCallback((payload: CoursesCachePayload) => {
    setCourses(payload.courses);
  }, []);

  const fetchData = useCallback(
    async (showSpinner: boolean) => {
      if (showSpinner) {
        setLoading(true);
      }

      try {
        const { data: courseRows, error: courseError } = await supabase
            .from("courses")
            .select(`
              id, title, thumbnail_url, price, rating_avg,
              created_at, total_duration_seconds, status, grade_level, description,
              enrollments:enrollments(count)
            `)
            .eq("status", "published")
            .order("created_at", { ascending: false });

        if (courseError) {
          throw courseError;
        }

        const normalizedCourses = ((courseRows as CourseRow[] | null) || []).map((course) => ({
          ...course,
          enrolled_count: course.enrollments?.[0]?.count ?? 0,
        }));

        const payload = {
          courses: normalizedCourses,
        };

        applyPayload(payload);
        writeClientCache(cacheKey, payload);
      } catch (error) {
        console.error("Fetch Courses Error:", error);
      } finally {
        setLoading(false);
      }
    },
    [applyPayload, cacheKey, supabase]
  );

  useEffect(() => {
    const cached = readClientCache<CoursesCachePayload>(cacheKey, COURSES_CACHE_TTL_MS);

    if (cached.data) {
      applyPayload(cached.data);
      setLoading(false);
    }

    void fetchData(!cached.data);

    const scheduleRefresh = () => {
      clearClientCache(cacheKey);

      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = setTimeout(() => {
        void fetchData(false);
      }, 150);
    };

    const channel = supabase
      .channel(`student-courses-v2-${user?.id || "guest"}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "courses" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "enrollments" }, scheduleRefresh)
      .subscribe();

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      supabase.removeChannel(channel);
    };
  }, [applyPayload, cacheKey, fetchData, supabase, user?.id]);

  const filteredCourses = useMemo(
    () =>
      courses.filter((course) => {
        const matchesSearch = course.title.toLowerCase().includes(search.toLowerCase());
        const matchesGrade = requiredGrade
          ? course.grade_level === requiredGrade
          : selectedGrade === "الكل" || course.grade_level === selectedGrade;
        return matchesSearch && matchesGrade;
      }),
    [courses, requiredGrade, search, selectedGrade]
  );

  return (
    <div className="min-h-screen bg-[var(--background)] pb-24 rtl font-sans" dir="rtl">
      <div className="relative bg-[var(--primary)] dark:bg-[var(--primary)]/90 pt-16 pb-32 overflow-hidden rounded-b-[4rem] shadow-2xl">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 pointer-events-none" />
        <div className="absolute top-0 right-0 w-full h-full bg-white/5 blur-[100px] pointer-events-none" />

        <div className="w-full px-6 md:px-12 relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 text-white text-[10px] font-black uppercase tracking-[0.3em]">
              <Sparkles className="w-4 h-4 text-amber-300" /> أكاديمية سمارة التعليمية
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-white tracking-tighter leading-none drop-shadow-2xl">
              {user ? "الدورات التدريبية" : "استكشف مستقبلك التعليمي"}
            </h1>
            <p className="max-w-2xl mx-auto text-white/70 font-bold text-xs md:text-sm">
              {user ? "استكمل رحلتك التعليمية نحو القمة اليوم!" : "تصفح أقوى الكورسات المصممة خصيصًا لتفوقك الدراسي."}
            </p>
          </motion.div>
        </div>
      </div>

      <div className="w-full px-6 md:px-12 -mt-14 relative z-40">
        <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/50 dark:border-slate-800 p-5 rounded-[2.5rem] shadow-[0_30px_100px_rgba(0,0,0,0.15)]">
          <div className="grid md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-2 relative group">
              <Search className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors" />
              <Input
                placeholder="ابحث عن اسم كورس أو محاضرة..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-14 bg-slate-50 dark:bg-slate-950 border-none pr-14 pl-6 rounded-2xl font-black text-slate-900 dark:text-white focus:ring-4 focus:ring-[var(--primary)]/5 transition-all text-sm shadow-inner"
              />
            </div>

            <div className="md:col-span-1 relative">
              <GraduationCap className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
              <select
                value={requiredGrade || selectedGrade}
                onChange={(event) => setSelectedGrade(event.target.value)}
                disabled={Boolean(requiredGrade)}
                className="w-full h-14 bg-slate-50 dark:bg-slate-950 border-none pr-14 pl-6 rounded-2xl font-black text-slate-900 dark:text-white focus:ring-4 focus:ring-[var(--primary)]/5 transition-all text-sm appearance-none cursor-pointer"
              >
                {GRADES.map((grade) => (
                  <option key={grade} value={grade}>
                    {grade}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-4 md:px-8 pt-12">
        {user && !requiredGrade && !loading && (
          <div className="mb-6 rounded-[2rem] border border-amber-200 bg-amber-50/90 px-6 py-5 text-right shadow-sm dark:border-amber-900/30 dark:bg-amber-950/10">
            <p className="text-sm font-black text-amber-700 dark:text-amber-400">
              يجب تحديد الصف الدراسي أولًا قبل عرض الكورسات المناسبة لك.
            </p>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
              <div key={item} className="bg-white dark:bg-slate-900 rounded-[2rem] h-[500px] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <AnimatePresence mode="popLayout">
              {(user && !requiredGrade ? [] : filteredCourses).map((course) => (
                <motion.div
                  key={course.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="group relative flex flex-col h-full bg-transparent overflow-visible transition-all duration-300"
                >
                  <div className="relative aspect-[16/11] overflow-hidden rounded-[1.5rem] shadow-[0_15px_40px_rgba(0,0,0,0.12)] z-10 transition-transform duration-500 group-hover:scale-[1.02]">
                    <Image
                      src={course.thumbnail_url || "/placeholder-course.jpg"}
                      className="object-cover"
                      alt={course.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw"
                    />
                    <div className="absolute top-0 right-0 overflow-hidden w-28 h-28 pointer-events-none z-20">
                      <div className="bg-[#E94E77] text-white text-[9px] font-black py-1 px-8 text-center absolute top-4 -right-8 rotate-45 shadow-lg flex items-center justify-center gap-1">
                        كورس مثبت
                      </div>
                    </div>
                  </div>

                  <div className="mx-3 -mt-12 mb-4 p-5 flex flex-col flex-1 text-right bg-white dark:bg-slate-900 rounded-[1.8rem] shadow-[0_20px_50px_rgba(0,0,0,0.12)] border border-slate-100 dark:border-slate-800 relative z-20 transition-all duration-300 group-hover:-translate-y-2">
                    <h3 className="font-black text-[16px] text-slate-900 dark:text-white leading-tight mb-3">
                      {course.title}
                    </h3>
                    
                    <div className="w-full h-px bg-slate-100 dark:bg-slate-800 mb-4" />

                    <div className="flex-1 overflow-hidden">
                      <div className="text-slate-500 dark:text-slate-400 font-bold text-[12px] leading-relaxed line-clamp-6">
                        {course.description || "لا يوجد وصف متاح حالياً لهذا الكورس."}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-col gap-3">
                      <div className="flex flex-col gap-3 w-full">
                        <Link href={`/courses/${course.id}`} className="w-full">
                           <button className="w-full py-3 rounded-full border-2 border-teal-400/30 text-teal-600 dark:text-teal-400 font-black text-[11px] hover:bg-teal-50 transition-colors">
                              الدخول للكورس
                           </button>
                        </Link>
                        <Link href={`/courses/${course.id}`} className="w-full">
                           <button className="w-full py-3 rounded-full bg-[#18AEDD] text-white font-black text-[11px] shadow-lg shadow-sky-500/20 hover:opacity-90 transition-opacity">
                              اشترك الآن !
                           </button>
                        </Link>
                      </div>

                      <div className="flex items-end justify-between pt-4 border-t border-slate-50 dark:border-slate-800/50">
                        <div className="space-y-2 text-[9px] font-black text-slate-400">
                           <div className="flex items-center gap-2">
                              <Trophy size={12} className="text-slate-300" />
                              <span>{course.grade_level}</span>
                           </div>
                           <div className="flex items-center gap-2">
                              <BookOpen size={12} className="text-slate-300" />
                              <span>{new Date(course.created_at).toLocaleDateString("ar-EG")}</span>
                           </div>
                        </div>

                        <div className="bg-[#00A8A8] text-white px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-sm">
                           <span className="text-[9px] font-bold leading-none">جنيهاً</span>
                           <span className="text-base font-black leading-none tabular-nums" dir="ltr">{course.price.toFixed(0)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
