"use client";

import { createClient } from "@/lib/supabase/client";
import { notFound, useParams } from "next/navigation";
import * as React from "react";
import NextImage from "next/image";
import {
  Clock,
  Users,
  Star,
  FileText,
  Video,
  ArrowRight,
  ChevronDown,
  Lock,
  Play,
  Sparkles,
  Zap,
  Crown,
  Layers,
  ShieldCheck,
  PlayCircle,
  HelpCircle,
  Trophy,
  CheckCircle2,
  Bookmark,
  GraduationCap,
  Sparkle
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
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
    if (!user) {
      router.push(`/login?redirectTo=/courses/${id}`);
      return;
    }

    if (course?.price === 0) {
      setIsEnrolling(true);
      try {
        const result = await enrollInFreeCourse(id);
        if (result.success) {
          toast.success("تم الالتحاق بالكورس بنجاح! 🎉");
          setIsEnrolled(true);
          router.refresh();
        } else {
          toast.error(result.error);
        }
      } catch (err) {
        toast.error("حدث خطأ أثناء الالتحاق");
      } finally {
        setIsEnrolling(false);
      }
    } else {
      router.push(`/courses/${id}/checkout`);
    }
  };

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: { user: currentUser } },
        { data: courseData, error: courseError },
        { count: enrollmentCount },
      ] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from("courses")
          .select("*, lessons (id, title, order_index, lesson_contents (*))")
          .eq("id", id)
          .single(),
        supabase.from("enrollments").select("*", { count: "exact", head: true }).eq("course_id", id),
      ]);

      if (courseError || !courseData) {
        setLoading(false);
        return;
      }

      const normalizedLessons = ((courseData as CourseRecord).lessons || [])
        .slice()
        .sort((a, b) => a.order_index - b.order_index)
        .map((lesson) => ({
          ...lesson,
          lesson_contents: (lesson.lesson_contents || []).slice().sort((a, b) => a.order_index - b.order_index),
        }));

      const normalizedCourse: CourseDetails = {
        ...(courseData as CourseRecord),
        enrolled_count: enrollmentCount || 0,
        lessons: normalizedLessons,
      };

      setCourse(normalizedCourse);
      if (normalizedLessons.length > 0) setExpandedLessons({ [normalizedLessons[0].id]: true });

      if (currentUser) {
        const { data: enrollment } = await supabase.from("enrollments").select("id").eq("course_id", id).eq("student_id", currentUser.id).maybeSingle();
        setIsEnrolled(Boolean(enrollment));
      }
    } catch (err) {
      console.error("CourseDetailError:", err);
    } finally {
      setLoading(false);
    }
  }, [id, supabase]);

  React.useEffect(() => { fetchData() }, [fetchData]);

  if (loading || authLoading || !isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0B0C10]">
        <div className="w-14 h-14 border-4 border-slate-100 border-t-[#18AEDD] rounded-full animate-spin" />
      </div>
    );
  }

  if (!course) return notFound();

  return (
    <div className="min-h-screen bg-[var(--background)] pb-24 font-sans text-right" dir="rtl">
      {/* VIBRANT COMPACT HEADER */}
      <div className="relative bg-[#18AEDD] pt-10 pb-32 overflow-hidden rounded-b-[3rem] shadow-xl">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
        <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[100%] bg-white/10 blur-[130px] rounded-full" />
        
        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="flex flex-col gap-6">
             <div className="flex flex-wrap items-center gap-3">
                <Link href="/courses" className="bg-white/20 backdrop-blur-xl text-white px-4 py-2 rounded-xl font-black text-[9px] border border-white/20 hover:bg-white/30 transition-all flex items-center gap-2">
                   <ArrowRight className="w-3.5 h-3.5" /> رجوع
                </Link>
                <div className="bg-amber-400 text-amber-900 px-4 py-2 rounded-xl font-black text-[9px] shadow-lg flex items-center gap-1.5">
                   <Bookmark className="w-3.5 h-3.5" /> {course.grade_level || "منهج تعليمي"}
                </div>
             </div>

             <h1 className="text-2xl md:text-4xl font-black text-white leading-tight tracking-tight drop-shadow-lg max-w-3xl">
                {course.title}
             </h1>

             <div className="flex flex-wrap items-center gap-4">
                {[
                  { i: Users, v: course.enrolled_count.toLocaleString(), l: "طالب منضم", c: "bg-indigo-500" },
                  { i: Trophy, v: "5.0", l: "التقييم العام", c: "bg-rose-500" },
                  { i: Clock, v: course.total_duration_seconds ? Math.ceil(course.total_duration_seconds / 3600) : "20+", l: "ساعة", c: "bg-teal-500" }
                ].map((stat, idx) => (
                  <div key={idx} className="bg-white/10 border border-white/20 backdrop-blur-xl p-3 px-4 rounded-2xl flex items-center gap-3 group">
                     <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform", stat.c)}>
                        <stat.i className="w-4 h-4" />
                     </div>
                     <div>
                        <p className="text-lg font-black text-white leading-none">{stat.v}</p>
                        <p className="text-[9px] font-bold text-white/50 mt-0.5 uppercase tracking-widest">{stat.l}</p>
                     </div>
                  </div>
                ))}
             </div>
          </div>
        </div>
      </div>

      {/* REFINED OVERLAPPING CONTENT */}
      <div className="max-w-6xl mx-auto px-6 -mt-20 relative z-20">
         <div className="grid lg:grid-cols-12 gap-6 items-start">
            
            {/* Purchase Card (Right Sidebar) - More Compact */}
            <div className="lg:col-span-4 lg:order-2 space-y-6 lg:sticky lg:top-6">
               <motion.div initial={{ y: 15, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-5 shadow-2xl border border-slate-100 dark:border-slate-800">
                  <div className="aspect-video relative rounded-[2rem] overflow-hidden mb-5 shadow-xl border-2 border-slate-50 dark:border-slate-800 group">
                     <NextImage src={course.thumbnail_url || "/placeholder-course.jpg"} alt={course.title} fill className="object-cover transition-transform duration-700 group-hover:scale-105" priority />
                     <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                     <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-14 h-14 bg-[#18AEDD] rounded-full flex items-center justify-center text-white shadow-xl hover:scale-105 transition-all cursor-pointer">
                           <Play className="w-6 h-6 fill-current ml-1" />
                        </div>
                     </div>
                  </div>

                  <div className="space-y-4 px-2">
                     <div className="flex items-center justify-between">
                        <div className="text-right">
                           <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">تكلفة المادة</p>
                           <div className="flex items-baseline gap-1.5">
                              <span className="text-3xl font-black text-slate-900 dark:text-white tabular-nums">{course.price > 0 ? course.price : "مجاناً"}</span>
                              <span className="text-[10px] font-black text-slate-400">ج.م</span>
                           </div>
                        </div>
                        <div className="w-11 h-11 bg-amber-400/10 rounded-xl flex items-center justify-center text-amber-500">
                           <Zap className="w-6 h-6 fill-current" />
                        </div>
                     </div>

                     <Button 
                        disabled={isEnrolling}
                        onClick={isEnrolled ? () => router.push(`/courses/${id}/learn`) : handleEnroll} 
                        className="w-full h-14 bg-[#18AEDD] hover:opacity-90 text-white rounded-2xl font-black text-xs shadow-lg transition-all active:scale-95"
                     >
                        <div className="flex items-center gap-3">
                           {isEnrolling ? "جاري التحميل..." : (isEnrolled ? "دخول لتعلم المحاضرات" : (course.price === 0 ? "ابدأ التعلم الآن (مجاناً)" : "اشترك في المادة الآن"))}
                           <ArrowRight className="w-4 h-4 rotate-180" />
                        </div>
                     </Button>

                     <div className="space-y-3 pt-3 border-t border-slate-50 dark:border-slate-800">
                        {[
                           { i: ShieldCheck, t: "دخول آمن للمنصة", c: "text-emerald-500" },
                           { i: Crown, t: "شهادة إتمام وتفوق", c: "text-amber-500" },
                           { i: Sparkles, t: "متابعة أسبوعية", c: "text-indigo-500" }
                        ].map((feat, idx) => (
                           <div key={idx} className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                              <feat.i className={cn("w-4 h-4", feat.c)} />
                              <span className="text-[11px] font-black text-slate-600 dark:text-slate-300">{feat.t}</span>
                           </div>
                        ))}
                     </div>
                  </div>
               </motion.div>
            </div>

            {/* Content Area (Left Side) */}
            <div className="lg:col-span-8 space-y-6">
               <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 md:p-10 shadow-xl border border-slate-100 dark:border-slate-800">
                  <h2 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mb-5 flex items-center gap-3">
                     <Sparkles className="w-6 h-6 text-[#18AEDD]" /> مقدمة عن الكورس
                  </h2>
                  <div className="text-slate-500 dark:text-slate-400 font-bold text-[13px] leading-[1.8] text-right" dir="rtl">
                     {course.description || "أهلاً بك في هذا المشوار التعليمي المميز، حيث نأخذك من الصفر وحتى الاحتراف بتنظيم دقيق ومحتوى عالي الجودة."}
                  </div>
               </div>

               <div className="space-y-5">
                  <div className="flex items-center justify-between px-4">
                     <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                        المحتوى الدراسي <GraduationCap className="w-5 h-5 text-[#18AEDD]" />
                     </h2>
                     <div className="bg-[#18AEDD] text-white px-4 py-1.5 rounded-xl font-black text-[10px] shadow-md">
                        {course.lessons.length} محاضرة 
                     </div>
                  </div>

                  <div className="space-y-3">
                     {course.lessons.map((lesson, idx) => (
                        <div 
                           key={lesson.id} 
                           className={cn(
                              "group/lesson bg-white dark:bg-slate-900 rounded-[1.8rem] border-2 transition-all duration-300 overflow-hidden",
                              expandedLessons[lesson.id] 
                                 ? "border-[#18AEDD]/20 shadow-xl" 
                                 : "border-transparent hover:border-slate-100"
                           )}
                        >
                           <div 
                              className="p-5 md:p-6 flex items-center justify-between cursor-pointer select-none"
                              onClick={() => setExpandedLessons(p => ({ ...p, [lesson.id]: !p[lesson.id] }))}
                           >
                              <div className="flex items-center gap-5">
                                 <div className={cn(
                                    "w-12 h-12 rounded-2xl flex items-center justify-center font-black text-base shadow-md transition-all",
                                    expandedLessons[lesson.id] ? "bg-[#18AEDD] text-white" : "bg-slate-50 dark:bg-slate-800 text-slate-400"
                                 )}>
                                    {(idx + 1).toString().padStart(2, '0')}
                                 </div>
                                 <div className="text-right">
                                    <h4 className="font-black text-base text-slate-900 dark:text-white group-hover/lesson:text-[#18AEDD] transition-colors">{lesson.title}</h4>
                                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">{lesson.lesson_contents?.length || 0} أجزاء تعليمية</p>
                                 </div>
                              </div>
                              <ChevronDown className={cn("w-5 h-5 transition-all text-slate-300", expandedLessons[lesson.id] && "rotate-180 text-[#18AEDD]")} />
                           </div>

                           <AnimatePresence>
                              {expandedLessons[lesson.id] && (
                                 <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                                    <div className="px-6 pb-6 space-y-2">
                                       {lesson.lesson_contents?.map((item) => (
                                          <div key={item.id} className="flex items-center justify-between p-4 bg-slate-50/50 dark:bg-slate-950 rounded-[1.5rem] border border-slate-100/30 group/item hover:bg-white transition-all">
                                             <div className="flex items-center gap-4">
                                                <div className={cn(
                                                   "w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-md",
                                                   item.content_type === "video" ? "bg-rose-500" : "bg-[#18AEDD]"
                                                )}>
                                                   {item.content_type === "video" ? <PlayCircle className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                                                </div>
                                                <div className="text-right">
                                                   <div className="flex items-center gap-2">
                                                      <span className="font-black text-sm text-slate-800 dark:text-slate-200 block">{item.title}</span>
                                                      {item.is_free_preview && (
                                                         <span className="bg-emerald-500/10 text-emerald-600 text-[8px] font-black px-2 py-0.5 rounded-md flex items-center gap-1">
                                                            <Sparkle className="w-2.5 h-2.5" /> معاينة
                                                         </span>
                                                      )}
                                                   </div>
                                                   <span className="text-[9px] font-bold text-slate-400 uppercase">{item.content_type === "video" ? "محاضرة مرئية" : "ملف PDF"}</span>
                                                </div>
                                             </div>
                                             {isEnrolled || item.is_free_preview ? (
                                                <Link href={`/courses/${id}/learn?contentId=${item.id}`}>
                                                  <Play className="w-3 h-3 text-[#18AEDD] fill-current hover:scale-125 transition-all" />
                                                </Link>
                                             ) : (
                                                <Lock className="w-4 h-4 text-slate-200" />
                                             )}
                                          </div>
                                       ))}
                                    </div>
                                 </motion.div>
                              )}
                           </AnimatePresence>
                        </div>
                     ))}
                  </div>
               </div>
            </div>

         </div>
      </div>
    </div>
  );
}
