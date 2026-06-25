"use client";

import { createClient } from "@/lib/supabase/client";
import { notFound, useParams } from "next/navigation";
import * as React from "react";
import NextImage from "next/image";
import {
  Clock,
  Users,
  ArrowRight,
  ChevronDown,
  Lock,
  Play,
  Sparkles,
  Zap,
  Crown,
  ShieldCheck,
  PlayCircle,
  FileText,
  Trophy,
  BookOpen,
  GraduationCap,
  Sparkle,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { enrollInFreeCourse } from "@/app/actions/enrollment";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

type LessonContent = {
  id: string;
  title: string;
  content_type: "video" | "pdf" | "quiz" | string;
  order_index: number;
  is_free_preview?: boolean;
};

type Lesson = {
  id: string;
  title: string;
  order_index: number;
  is_free_preview?: boolean;
  lesson_contents: LessonContent[] | null;
};

type CourseRecord = {
  id: string;
  title: string;
  thumbnail_url: string | null;
  grade_level: string | null;
  total_duration_seconds: number | null;
  price: number;
  lessons: Lesson[] | null;
  description: string | null;
};

type CourseDetails = CourseRecord & {
  enrolled_count: number;
  lessons: Lesson[];
};

/* ─── Decorative SVG helpers ─── */
function WaveDecoration() {
  return (
    <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 1440 80" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <path fill="var(--background, #fff)" d="M0,40 C360,80 1080,0 1440,40 L1440,80 L0,80 Z" />
    </svg>
  );
}

function GeometricDot({ className }: { className?: string }) {
  return (
    <svg width="6" height="6" viewBox="0 0 6 6" className={className}>
      <circle cx="3" cy="3" r="3" fill="currentColor" />
    </svg>
  );
}

/* ─── Content Type Icon ─── */
function ContentIcon({ type }: { type: string }) {
  if (type === "video") return <PlayCircle className="w-4 h-4" />;
  if (type === "pdf") return <FileText className="w-4 h-4" />;
  return <BookOpen className="w-4 h-4" />;
}

/* ─── Main Component ─── */
export default function CourseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [supabase] = React.useState(() => createClient());
  const { user, isInitialized, isLoading: authLoading } = useAuth();

  const [course, setCourse] = React.useState<CourseDetails | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [isEnrolled, setIsEnrolled] = React.useState(false);
  const [isEnrolling, setIsEnrolling] = React.useState(false);
  const [expandedLessons, setExpandedLessons] = React.useState<Record<string, boolean>>({});

  const handleEnroll = async () => {
    if (!user) { router.push(`/login?redirectTo=/courses/${id}`); return; }
    if (course?.price === 0) {
      setIsEnrolling(true);
      try {
        const result = await enrollInFreeCourse(id);
        if (result.success) { toast.success("تم الالتحاق بالكورس بنجاح! 🎉"); setIsEnrolled(true); router.refresh(); }
        else toast.error(result.error);
      } catch { toast.error("حدث خطأ أثناء الالتحاق"); }
      finally { setIsEnrolling(false); }
    } else { router.push(`/courses/${id}/checkout`); }
  };

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: { user: currentUser } }, { data: courseData, error }, { count }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("courses").select("*, lessons (id, title, order_index, lesson_contents (*))").eq("id", id).single(),
        supabase.from("enrollments").select("*", { count: "exact", head: true }).eq("course_id", id),
      ]);
      if (error || !courseData) { setLoading(false); return; }
      const lessons = ((courseData as CourseRecord).lessons || [])
        .sort((a, b) => a.order_index - b.order_index)
        .map(l => ({ ...l, lesson_contents: (l.lesson_contents || []).sort((a, b) => a.order_index - b.order_index) }));
      setCourse({ ...(courseData as CourseRecord), enrolled_count: count || 0, lessons });
      if (lessons.length > 0) setExpandedLessons({ [lessons[0].id]: true });
      if (currentUser) {
        const { data: enrollment } = await supabase.from("enrollments").select("id").eq("course_id", id).eq("student_id", currentUser.id).maybeSingle();
        setIsEnrolled(Boolean(enrollment));
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [id, supabase]);

  React.useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Loading ── */
  if (loading || authLoading || !isInitialized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-5 bg-[var(--background)]">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
          <div className="absolute inset-0 rounded-full border-4 border-t-primary animate-spin" />
        </div>
        <p className="text-sm font-bold text-slate-400">جاري تحميل تفاصيل الكورس…</p>
      </div>
    );
  }

  if (!course) return notFound();

  const hours = course.total_duration_seconds ? Math.ceil(course.total_duration_seconds / 3600) : null;
  const totalContents = course.lessons.reduce((acc, l) => acc + (l.lesson_contents?.length || 0), 0);

  return (
    <div className="min-h-screen bg-[var(--background)] text-right" dir="rtl">

      {/* ══════════ HERO BANNER ══════════ */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#f0f9ff] via-[#e8f5fd] to-[#eef4ff] dark:from-[#0f2a3f] dark:via-[#0d1b2a] dark:to-[#0b2533]">

        {/* Calligraphy motifs */}
        <div className="absolute top-0 right-0 opacity-[0.06] dark:opacity-[0.04] pointer-events-none select-none text-primary" style={{ fontSize: "22rem", fontFamily: "'Scheherazade New', serif", lineHeight: 1, transform: "translate(20%, -20%)" }}>ض</div>
        <div className="absolute bottom-0 left-10 opacity-[0.06] dark:opacity-[0.04] pointer-events-none select-none text-primary" style={{ fontSize: "16rem", fontFamily: "'Scheherazade New', serif", lineHeight: 1, transform: "translateY(30%)" }}>ع</div>

        {/* Glowing orbs */}
        <div className="absolute top-[-80px] right-[-80px] w-[400px] h-[400px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(var(--primary-rgb), 0.12) 0%, transparent 70%)" }} />
        <div className="absolute bottom-[-60px] left-[-60px] w-[300px] h-[300px] rounded-full pointer-events-none" style={{ background: "radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)" }} />

        {/* Grid lines overlay */}
        <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "linear-gradient(rgba(var(--primary-rgb), 0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(var(--primary-rgb), 0.04) 1px, transparent 1px)", backgroundSize: "40px 40px" }} />

        <div className="max-w-6xl mx-auto px-5 md:px-10 pt-10 pb-28 relative z-10">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 mb-8">
            <Link href="/courses" className="flex items-center gap-2 text-slate-500 dark:text-white/60 hover:text-primary dark:hover:text-white transition-colors text-xs font-bold group">
              <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              جميع الكورسات
            </Link>
            <GeometricDot className="text-slate-300 dark:text-white/20" />
            <span className="text-slate-400 dark:text-white/40 text-xs font-bold truncate max-w-[200px]">{course.title}</span>
          </div>

          <div className="grid lg:grid-cols-2 gap-10 items-center">
            {/* Left: Course info */}
            <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }} className="space-y-6">
              {/* Badges */}
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black text-amber-600 dark:text-amber-300 border border-amber-300/30 bg-amber-50 dark:bg-amber-300/10">
                  <GraduationCap className="w-3.5 h-3.5" />
                  {course.grade_level || "متاح للجميع"}
                </span>
                {course.price === 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-black text-emerald-600 dark:text-emerald-300 border border-emerald-300/30 bg-emerald-50 dark:bg-emerald-300/10">
                    <Sparkles className="w-3.5 h-3.5" />
                    مجاناً
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-3xl md:text-4xl font-black text-slate-800 dark:text-white leading-tight tracking-tight">
                {course.title}
              </h1>

              {/* Description (short) */}
              {course.description && (
                <p className="text-slate-500 dark:text-white/60 text-sm leading-relaxed font-medium line-clamp-3">
                  {course.description}
                </p>
              )}

              {/* Stats row */}
              <div className="flex flex-wrap gap-3">
                {[
                  { icon: Users, value: course.enrolled_count.toLocaleString("ar-EG"), label: "طالب ملتحق", color: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-400/10 border-sky-200 dark:border-sky-400/20" },
                  { icon: Trophy, value: "5.0 ⭐", label: "تقييم الطلاب", color: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-400/10 border-amber-200 dark:border-amber-400/20" },
                  ...(hours ? [{ icon: Clock, value: `${hours}+ ساعة`, label: "إجمالي المدة", color: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-400/10 border-violet-200 dark:border-violet-400/20" }] : []),
                  { icon: BookOpen, value: `${course.lessons.length} محاضرة`, label: `${totalContents} محتوى`, color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 border-emerald-200 dark:border-emerald-400/20" },
                ].map((stat, i) => (
                  <div key={i} className={cn("flex items-center gap-2.5 px-4 py-2.5 rounded-2xl border backdrop-blur-sm text-xs font-bold", stat.color)}>
                    <stat.icon className="w-4 h-4" />
                    <div>
                      <div className="font-black leading-none">{stat.value}</div>
                      <div className="opacity-60 text-[9px] mt-0.5">{stat.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right: Thumbnail preview */}
            <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.2 }} className="relative lg:block hidden">
              <div className="relative rounded-3xl overflow-hidden shadow-[0_30px_60px_rgba(var(--primary-rgb),0.15)] dark:shadow-[0_40px_80px_rgba(0,0,0,0.5)] border border-primary/20 dark:border-white/10 aspect-video">
                <NextImage src={course.thumbnail_url || "/placeholder-course.jpg"} alt={course.title} fill sizes="600px" className="object-cover" priority quality={80} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-white/80 dark:bg-white/20 backdrop-blur-md border border-white/60 dark:border-white/30 flex items-center justify-center cursor-pointer hover:scale-110 transition-transform shadow-2xl">
                    <Play className="w-7 h-7 text-primary dark:text-white fill-current ml-1" />
                  </div>
                </div>
              </div>
              {/* Floating price chip */}
              <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 4, repeat: Infinity }} className="absolute -bottom-4 -right-4 bg-white dark:bg-slate-800 rounded-2xl px-4 py-3 shadow-2xl border border-slate-100 dark:border-slate-700 flex items-center gap-2">
                <span className="text-2xl font-black text-slate-800 dark:text-white">{course.price > 0 ? course.price : "مجاناً"}</span>
                {course.price > 0 && <span className="text-xs font-black text-slate-400">ج.م</span>}
              </motion.div>
            </motion.div>
          </div>
        </div>

        <WaveDecoration />
      </div>

      {/* ══════════ MAIN CONTENT ══════════ */}
      <div className="max-w-6xl mx-auto px-5 md:px-10 -mt-8 relative z-20 pb-24">
        <div className="grid lg:grid-cols-12 gap-8 items-start">

          {/* ── RIGHT SIDEBAR (Purchase Card) ── */}
          <div className="lg:col-span-4 lg:order-2 lg:sticky lg:top-6 space-y-5">
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-[0_20px_60px_rgba(0,0,0,0.1)] border border-slate-100 dark:border-slate-800 overflow-hidden">

              {/* Thumbnail (mobile + sidebar) */}
              <div className="relative aspect-video overflow-hidden">
                <NextImage src={course.thumbnail_url || "/placeholder-course.jpg"} alt={course.title} fill sizes="(max-width: 1024px) 100vw, 420px" className="object-cover" quality={70} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                <div className="absolute bottom-3 right-3">
                  <span className="bg-primary text-white text-[9px] font-black px-2.5 py-1 rounded-lg shadow-lg">
                    {course.grade_level}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-5">
                {/* Price */}
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">تكلفة المادة</p>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-black text-slate-900 dark:text-white tabular-nums">
                        {course.price > 0 ? course.price : "مجاناً"}
                      </span>
                      {course.price > 0 && <span className="text-sm font-black text-slate-400">ج.م</span>}
                    </div>
                  </div>
                  <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center">
                    <Zap className="w-6 h-6 text-primary" />
                  </div>
                </div>

                {/* CTA Button */}
                <button
                  disabled={isEnrolling}
                  onClick={isEnrolled ? () => router.push(`/courses/${id}/learn`) : handleEnroll}
                  className="w-full h-14 rounded-2xl font-black text-sm bg-primary hover:opacity-90 text-white shadow-[0_8px_24px_rgba(var(--primary-rgb),0.35)] hover:shadow-[0_12px_30px_rgba(var(--primary-rgb),0.45)] transition-all active:scale-[0.98] flex items-center justify-center gap-3"
                >
                  <span>{isEnrolling ? "جاري التحميل…" : isEnrolled ? "دخول للمحاضرات" : course.price === 0 ? "ابدأ التعلم مجاناً" : "اشترك الآن في الكورس"}</span>
                  {!isEnrolling && <ArrowRight className="w-4 h-4 rotate-180" />}
                </button>

                {/* Trust features */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {[
                    { icon: ShieldCheck, text: "دخول آمن ومحمي للمنصة", color: "text-emerald-500" },
                    { icon: Crown, text: "شهادة إتمام معتمدة", color: "text-amber-500" },
                    { icon: Sparkles, text: "دعم أسبوعي مباشر", color: "text-indigo-500" },
                    { icon: CheckCircle2, text: "محتوى محدّث باستمرار", color: "text-sky-500" },
                  ].map((f, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <f.icon className={cn("w-4 h-4 flex-shrink-0", f.color)} />
                      <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">{f.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* Quick stats card */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-5 border border-slate-100 dark:border-slate-800 shadow-md space-y-3">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">نظرة سريعة</h3>
              {[
                { label: "عدد المحاضرات", value: `${course.lessons.length} محاضرة` },
                { label: "المحتوى الكلي", value: `${totalContents} ملف / فيديو` },
                { label: "المرحلة الدراسية", value: course.grade_level || "للجميع" },
                ...(hours ? [{ label: "المدة الإجمالية", value: `${hours} ساعة تقريباً` }] : []),
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <span className="text-[11px] font-black text-slate-400">{item.label}</span>
                  <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── LEFT CONTENT AREA ── */}
          <div className="lg:col-span-8 space-y-6">

            {/* Description Card */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="bg-white dark:bg-slate-900 rounded-[2rem] p-8 shadow-md border border-slate-100 dark:border-slate-800 relative overflow-hidden">
              {/* Decorative accent */}
              <div className="absolute top-0 right-0 w-32 h-32 opacity-[0.03] pointer-events-none select-none" style={{ fontSize: "8rem", fontFamily: "'Scheherazade New', serif", lineHeight: 1, color: "var(--primary)" }}>ب</div>

              <h2 className="text-lg font-black text-slate-900 dark:text-white mb-4 flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                نبذة عن الكورس
              </h2>
              <p className="text-slate-500 dark:text-slate-400 text-sm leading-[2] font-medium">
                {course.description || "أهلاً بك في هذا المشوار التعليمي المميز، حيث نأخذك من الصفر وحتى الاحتراف بتنظيم دقيق ومحتوى عالي الجودة يضمن التفوق والتميز."}
              </p>
            </motion.div>

            {/* Lessons Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
                    <GraduationCap className="w-4 h-4 text-primary" />
                  </div>
                  المحتوى الدراسي
                </h2>
                <span className="bg-primary text-white px-3 py-1 rounded-xl font-black text-[10px] shadow-md">
                  {course.lessons.length} محاضرة
                </span>
              </div>

              <div className="space-y-3">
                {course.lessons.map((lesson, idx) => {
                  const isOpen = expandedLessons[lesson.id];
                  const contentCount = lesson.lesson_contents?.length || 0;
                  return (
                    <motion.div
                      key={lesson.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className={cn(
                        "bg-white dark:bg-slate-900 rounded-[1.5rem] border-2 transition-all duration-300 overflow-hidden",
                        isOpen 
                          ? "border-primary/30 shadow-[0_8px_30px_rgba(var(--primary-rgb),0.08)]" 
                          : "border-slate-200 dark:border-slate-800 hover:border-primary/20 shadow-sm"
                      )}
                    >
                      {/* Lesson Header */}
                      <button
                        className="w-full p-5 flex items-center justify-between cursor-pointer select-none group/lesson text-right"
                        onClick={() => setExpandedLessons(p => ({ ...p, [lesson.id]: !p[lesson.id] }))}
                      >
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm transition-all duration-300 flex-shrink-0",
                            isOpen ? "bg-primary text-white shadow-[0_4px_14px_rgba(var(--primary-rgb),0.4)]" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          )}>
                            {(idx + 1).toString().padStart(2, "0")}
                          </div>
                          <div>
                            <h4 className={cn("font-black text-sm transition-colors", isOpen ? "text-primary" : "text-slate-800 dark:text-slate-200 group-hover/lesson:text-primary")}>
                              {lesson.title}
                            </h4>
                            <p className="text-[10px] font-bold text-slate-400 mt-0.5 flex items-center gap-1">
                              <BookOpen className="w-3 h-3" />
                              {contentCount} محتوى تعليمي
                            </p>
                          </div>
                        </div>
                        <div className={cn(
                          "w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-300 flex-shrink-0",
                          isOpen 
                            ? "bg-primary/10 text-primary rotate-180" 
                            : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500"
                        )}>
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </button>

                      {/* Lesson Contents */}
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3 }}
                          >
                            <div className="px-5 pb-5 space-y-2">
                              <div className="h-px bg-slate-100 dark:bg-slate-800 mb-3" />
                              {lesson.lesson_contents?.map((item, cIdx) => (
                                <div
                                  key={item.id}
                                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 hover:bg-primary/5 dark:hover:bg-slate-800 border border-slate-100 dark:border-transparent hover:border-primary/10 dark:hover:border-slate-700 transition-all group/item"
                                >
                                  <div className="flex items-center gap-3">
                                    <div className={cn(
                                      "w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm flex-shrink-0",
                                      item.content_type === "video" ? "bg-rose-500" : item.content_type === "pdf" ? "bg-primary" : "bg-violet-500"
                                    )}>
                                      <ContentIcon type={item.content_type} />
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-sm font-black text-slate-800 dark:text-slate-200">{item.title}</span>
                                        {item.is_free_preview && (
                                          <span className="bg-emerald-500/10 text-emerald-600 text-[8px] font-black px-2 py-0.5 rounded-md flex items-center gap-1">
                                            <Sparkle className="w-2.5 h-2.5" /> معاينة
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[9px] font-bold text-slate-400 uppercase">
                                        {item.content_type === "video" ? "محاضرة مرئية" : item.content_type === "pdf" ? "ملف PDF" : "اختبار"}
                                      </span>
                                    </div>
                                  </div>

                                  {isEnrolled || item.is_free_preview ? (
                                    <Link href={`/courses/${id}/learn?contentId=${item.id}`}>
                                      <div className="w-8 h-8 rounded-xl bg-primary/10 hover:bg-primary flex items-center justify-center text-primary hover:text-white transition-all group-hover/item:scale-110">
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                      </div>
                                    </Link>
                                  ) : (
                                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                      <Lock className="w-3.5 h-3.5 text-slate-300" />
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Bottom CTA Banner */}
            <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="relative overflow-hidden rounded-[2rem] p-8 text-white" style={{ background: "linear-gradient(135deg, #0d476e, var(--primary))" }}>
              <div className="absolute top-0 left-0 opacity-[0.06] pointer-events-none select-none" style={{ fontSize: "10rem", fontFamily: "'Scheherazade New', serif", lineHeight: 1 }}>ن</div>
              <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)", backgroundSize: "30px 30px" }} />

              <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-5">
                <div>
                  <h3 className="text-xl font-black mb-1">مستعد للبدء؟</h3>
                  <p className="text-white/70 text-sm font-medium">انضم لآلاف الطلاب الذين غيّروا مستقبلهم الدراسي</p>
                </div>
                <button
                  onClick={isEnrolled ? () => router.push(`/courses/${id}/learn`) : handleEnroll}
                  disabled={isEnrolling}
                  className="flex-shrink-0 px-8 py-3 bg-white text-primary rounded-2xl font-black text-sm hover:shadow-2xl transition-all active:scale-95 shadow-lg"
                >
                  {isEnrolled ? "دخول المحاضرات" : course.price === 0 ? "ابدأ مجاناً الآن" : "اشترك في الكورس"}
                </button>
              </div>
            </motion.div>

          </div>
        </div>
      </div>
    </div>
  );
}
