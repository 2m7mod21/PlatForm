"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Search,
  Sparkles,
  GraduationCap,
  Trophy,
  BookOpen,
  RefreshCcw,
} from "lucide-react";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import { buildScopedCacheKey, writeClientCache, clearClientCache } from "@/lib/client-cache";
import type { CourseCard, CoursesCachePayload } from "@/lib/student-course-types";
import { useSearchParams } from "next/navigation";
import { revalidateCoursesAction } from "@/app/actions/cache";
import { toast } from "sonner";
import { cn } from "@/lib/utils";



const GRADES = [
  "الكل",
  "الأول الثانوي",
  "الثاني الثانوي",
  "الثالث الثانوي",
  "الأول الإعدادي",
  "الثاني الإعدادي",
  "الثالث الإعدادي"
];



type EnrollmentCountRow = {
  count: number | null;
};

type CourseRow = Omit<CourseCard, "enrolled_count"> & {
  enrollments?: EnrollmentCountRow[] | null;
};

type CoursesPageClientProps = {
  initialData?: CoursesCachePayload | null;
};

export default function CoursesPageClient({
  initialData = null,
}: CoursesPageClientProps) {
  const { user, profile } = useAuth();
  const searchParams = useSearchParams();
  const prefersReducedMotion = useReducedMotion();
  const [supabase] = useState(() => createClient());

  const [courses, setCourses] = useState<CourseCard[]>(initialData?.courses ?? []);
  const [selectedGrade, setSelectedGrade] = useState("الكل");
  const [loading, setLoading] = useState(!initialData);
  const [search, setSearch] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const requiredGrade = user ? profile?.grade_level || null : null;

  const cacheKey = buildScopedCacheKey("student-courses-simplified", user?.id);

  useEffect(() => {
    if (profile?.grade_level) {
      setSelectedGrade(profile.grade_level);
      return;
    }
    const gradeFromUrl = searchParams.get("grade");
    if (gradeFromUrl) {
      const gradeMap: Record<string, string> = {
        'sec1': 'الأول الثانوي',
        'sec2': 'الثاني الثانوي',
        'sec3': 'الثالث الثانوي',
        'prep1': 'الأول الإعدادي',
        'prep2': 'الثاني الإعدادي',
        'prep3': 'الثالث الإعدادي'
      };
      const mappedGrade = gradeMap[gradeFromUrl] || gradeFromUrl;
      if (GRADES.includes(mappedGrade)) {
        setSelectedGrade(mappedGrade);
      }
    }
  }, [profile?.grade_level, searchParams]);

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

        if (courseError) throw courseError;

        const normalizedCourses = ((courseRows as CourseRow[] | null) || []).map((course) => ({
          ...course,
          enrolled_count: course.enrollments?.[0]?.count ?? 0,
        }));

        const payload = {
          courses: normalizedCourses,
          fetchedAt: Date.now()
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

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      // 1. Clear Server Cache (Redis + ISR)
      const res = await revalidateCoursesAction();

      if (res.success) {
        // 2. Clear Browser Cache
        clearClientCache(cacheKey);
        // 3. Fetch Fresh Data
        await fetchData(true);
        toast.success("تم تحديث البيانات بنجاح");
      } else {
        toast.error("فشل تحديث البيانات");
      }
    } catch (err) {
      toast.error("حدث خطأ أثناء التحديث");
    } finally {
      setIsRefreshing(false);
    }
  };


  // On mount: show initialData from Redis immediately.
  // Only fetch from Supabase if there is NO data at all (first ever visit).
  // Updates happen only via manual refresh button or admin invalidation.
  useEffect(() => {
    if (initialData) {
      applyPayload(initialData);
      writeClientCache(cacheKey, initialData);
      setLoading(false);
    } else {
      // No server data at all — fetch fresh
      void fetchData(true);
    }
  }, [applyPayload, cacheKey, fetchData, initialData]);

  const filteredCourses = useMemo(
    () =>
      courses.filter((course) => {
        const matchesSearch = course.title.toLowerCase().includes(search.toLowerCase());
        const isPublicCourse = course.grade_level === "عام" || !course.grade_level;
        const matchesGrade = requiredGrade
          ? isPublicCourse || course.grade_level === requiredGrade
          : selectedGrade === "الكل" || isPublicCourse || course.grade_level === selectedGrade;
        return matchesSearch && matchesGrade;
      }),
    [courses, requiredGrade, search, selectedGrade]
  );

  return (
    <div className="min-h-screen bg-[var(--background)] pb-24 rtl" dir="rtl">
      <div className="relative bg-primary pt-16 pb-32 overflow-hidden rounded-b-[4rem] shadow-2xl">
        <div className="absolute inset-0 bg-black/10 pointer-events-none" />
        <div className="w-full px-6 md:px-12 relative z-10 text-center">
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 text-white text-[10px] font-black uppercase tracking-[0.3em]">
              <Sparkles className="w-4 h-4 text-amber-300" /> أكاديمية مسعود التعليمية
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-white tracking-tighter leading-none drop-shadow-2xl">
              {user ? "الدورات التدريبية" : "استكشف مستقبلك التعليمي"}
            </h1>
            <p className="max-w-2xl mx-auto text-white/70 font-bold text-xs md:text-sm">
              {user ? "استكمل رحلتك التعليمية نحو القمة اليوم!" : "تصفح أقوى الكورسات المصممة خصيصاً لتفوقك الدراسي."}
            </p>

            <button
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl border border-white/20 text-white text-xs font-black transition-all active:scale-95 disabled:opacity-50"
            >
              <RefreshCcw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
              {isRefreshing ? "جاري التحديث..." : "تحديث القائمة"}
            </button>
          </motion.div>


        </div>
      </div>

      <div className="w-full px-6 md:px-12 -mt-14 relative z-40">
        <div className="bg-card border border-[var(--border)] p-5 rounded-[2.5rem] shadow-[var(--card-shadow)]">
          <div className="grid md:grid-cols-3 gap-4 items-center">
            <div className="md:col-span-2 relative group">
              <Search className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--muted-foreground)] group-focus-within:text-primary transition-colors" />
              <Input
                placeholder="ابحث عن اسم كورس أو محاضرة..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-14 bg-[var(--muted)] border-none pr-14 pl-6 rounded-2xl font-black text-[var(--foreground)] focus:ring-4 focus:ring-primary/5 transition-all text-sm shadow-inner"
              />
            </div>
            <div className="md:col-span-1 relative">
              <GraduationCap className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--muted-foreground)]" />
              <select
                value={requiredGrade || selectedGrade}
                onChange={(event) => setSelectedGrade(event.target.value)}
                disabled={Boolean(requiredGrade)}
                className="w-full h-14 bg-[var(--muted)] border-none pr-14 pl-6 rounded-2xl font-black text-[var(--foreground)] focus:ring-4 focus:ring-primary/5 transition-all text-sm appearance-none cursor-pointer"
              >
                {GRADES.map((grade) => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-4 md:px-8 pt-12">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((item) => (
              <div key={item} className="bg-card rounded-[2rem] h-[500px] animate-pulse border border-[var(--border)]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
            <AnimatePresence mode="popLayout">
              {filteredCourses.map((course) => (
                <motion.div
                  key={course.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="group relative flex flex-col h-full overflow-visible"
                >
                  <div className="relative aspect-[16/11] overflow-hidden rounded-[1.5rem] shadow-[0_15px_40px_rgba(0,0,0,0.12)] z-10 transition-transform duration-500 group-hover:scale-[1.02]">
                    <Image
                      src={course.thumbnail_url || "/placeholder-course.jpg"}
                      className="object-cover"
                      alt={course.title}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 25vw"
                    />
                  </div>

                  <div className="mx-3 -mt-12 mb-4 p-5 flex flex-col flex-1 text-right bg-card rounded-[1.8rem] shadow-[var(--card-shadow)] border border-[var(--border)] relative z-20 transition-all duration-300 group-hover:-translate-y-2 group-hover:shadow-[var(--card-shadow-hover)] group-hover:border-primary/30">
                    <h3 className="font-black text-[16px] text-[var(--foreground)] leading-tight mb-3 group-hover:text-primary transition-colors">
                      {course.title}
                    </h3>


                    <div className="flex-1 overflow-hidden">
                      <div className="text-[var(--muted-foreground)] font-bold text-[12px] leading-relaxed line-clamp-6">
                        {course.description || "لا يوجد وصف متاح حالياً لهذا الكورس."}
                      </div>
                    </div>

                    <div className="mt-6 flex flex-col gap-3">
                      <div className="flex flex-col gap-3 w-full">
                        <Link href={`/courses/${course.id}`} className="w-full">
                          <button className="w-full py-3 rounded-full border-2 border-primary/20 text-primary font-black text-[11px] hover:bg-primary/10 transition-all active:scale-[0.98]">
                            الدخول للكورس
                          </button>
                        </Link>
                        <Link href={`/courses/${course.id}`} className="w-full">
                          <button className="w-full py-3 rounded-full bg-primary text-primary-foreground font-black text-[11px] shadow-lg shadow-primary hover:shadow-primary transition-all active:scale-[0.98]">
                            اشترك الآن !
                          </button>
                        </Link>
                      </div>
                    </div>

                    <div className="flex items-end justify-between pt-4">
                      <div className="space-y-2 text-[9px] font-black text-[var(--muted-foreground)]">
                        <div className="flex items-center gap-2">
                          <Trophy size={12} className="text-[var(--muted-foreground)] opacity-50" />
                          <span>{course.grade_level}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <BookOpen size={12} className="text-[var(--muted-foreground)] opacity-50" />
                          <span>{new Date(course.created_at).toLocaleDateString("ar-EG")}</span>
                        </div>
                      </div>
 
                      <div className="bg-status-success text-primary-foreground px-3 py-1.5 rounded-lg flex items-center gap-1 shadow-sm">
                        <span className="text-[9px] font-bold leading-none">جنيهاً</span>
                        <span className="text-base font-black leading-none tabular-nums" dir="ltr">
                          {course.price.toFixed(0)}
                        </span>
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
