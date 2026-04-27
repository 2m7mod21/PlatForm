"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/components/providers/LanguageContext";
import { createClient } from "@/lib/supabase/client";
import {
   Trophy,
   Award,
   Target,
   Flame,
   Clock,
   CheckCircle2,
   ChevronRight,
   BookOpen,
   Activity,
   Medal,
   Loader2,
   ArrowUpRight,
   BrainCircuit
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

const dayNames = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

interface Session {
   created_at: string;
   started_at?: string;
   duration_minutes: number;
}

interface Enrollment {
   course_id: string;
   progress_percent: number;
   courses?: {
      title: string;
      subject: string;
      thumbnail_url: string;
   };
}

interface CourseProgress {
   course_id: string;
   completed_contents: number;
   total_contents: number;
}

interface QuizAttempt {
   total_score: number;
   quiz?: {
      max_score: number;
   } | {
      max_score: number;
   }[];
}

interface ProgressCourseCard extends Enrollment {
   completed: number;
   total: number;
   percent: number;
}

export default function ProgressPage() {
   useLanguage();
   const { profile } = useAuth();
   const prefersReducedMotion = useReducedMotion();
   const supabase = createClient();

   const [loading, setLoading] = useState(true);
   const [activityData, setActivityData] = useState<number[]>([0, 0, 0, 0, 0, 0, 0]);
   const [progressData, setProgressData] = useState<ProgressCourseCard[]>([]);
   const [globalStats, setGlobalStats] = useState({
      totalProgress: 0,
      totalMins: 0,
      streak: 0,
      certificates: 0,
      completedItems: 0,
      totalItems: 0,
      avgQuizScore: 0
   });

   const fetchRealProgress = useCallback(async () => {
      if (!profile) return;

      try {
         // 1. Fetch sessions for time and streak
         const { data: sessions } = await supabase
            .from('student_sessions')
            .select('created_at, started_at, duration_minutes')
            .eq('student_id', profile.id) as { data: Session[] | null };

         const totalMins = sessions?.reduce((acc: number, curr: Session) => acc + (curr.duration_minutes || 0), 0) || 0;

         // Calculate Streak
         let streakCount = 0;
         if (sessions && sessions.length > 0) {
            const activeDays = Array.from(new Set(sessions.map((s: Session) =>
               new Date(s.created_at || s.started_at || "").toDateString()
            ))).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());

            const today = new Date().toDateString();
            const yesterday = new Date(Date.now() - 86400000).toDateString();
            const lastDate = activeDays[0];

            if (lastDate === today || lastDate === yesterday) {
               streakCount = 1;
               for (let i = 1; i < activeDays.length; i++) {
                  const prevDate = new Date(activeDays[i - 1]);
                  const currDate = new Date(activeDays[i]);
                  const diffDays = (prevDate.getTime() - currDate.getTime()) / (1000 * 3600 * 24);
                  if (diffDays <= 1.1) streakCount++;
                  else break;
               }
            }
         }

         // Calculate Last 7 Days Activity
         const activity = Array(7).fill(0);
         const now = new Date();
         for (let i = 0; i < 7; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() - (6 - i));
            const dateStr = d.toDateString();
            const mins = sessions?.filter(s => new Date(s.created_at || s.started_at || "").toDateString() === dateStr)
               .reduce((acc: number, curr: Session) => acc + (curr.duration_minutes || 0), 0) || 0;
            activity[i] = Math.min(100, (mins / 120) * 100);
         }
         setActivityData(activity);

         // 2. Fetch Enrollments & View Progress
         const { data: enrollments } = await supabase
            .from('enrollments')
            .select('course_id, progress_percent, courses(title, subject, thumbnail_url)')
            .eq('student_id', profile.id) as { data: Enrollment[] | null };

         const { data: realProgress } = await supabase
            .from('student_course_progress')
            .select('course_id, completed_contents, total_contents')
            .eq('student_id', profile.id) as { data: CourseProgress[] | null };

         const { data: quizAttempts } = await supabase
            .from('quiz_attempts')
            .select('total_score, quiz:quizzes(max_score)')
            .eq('student_id', profile.id)
            .eq('status', 'submitted') as { data: QuizAttempt[] | null };

         // Calculate aggregate data
         let totalC = 0;
         let totalP = 0;

         const coursesList = (enrollments || []).map(e => {
            const stats = (realProgress || []).find(p => p.course_id === e.course_id);
            const c = stats?.completed_contents || 0;
            const t = stats?.total_contents || 0;
            totalC += c;
            totalP += t;
            return {
               ...e,
               completed: c,
               total: t,
               percent: t > 0 ? Math.round((c / t) * 100) : 0
            };
         });

         const avgScore = quizAttempts && quizAttempts.length > 0
            ? Math.round(quizAttempts.reduce((acc: number, curr: QuizAttempt) => {
               const quizObj = Array.isArray(curr.quiz) ? curr.quiz[0] : curr.quiz;
               const max = quizObj?.max_score || 100;
               return acc + ((curr.total_score / max) * 100);
            }, 0) / quizAttempts.length)
            : 0;

         const newStats = {
            totalProgress: totalP > 0 ? Math.round((totalC / totalP) * 100) : 0,
            totalMins: totalMins,
            streak: streakCount,
            certificates: coursesList.filter(c => c.percent === 100).length,
            completedItems: totalC,
            totalItems: totalP,
            avgQuizScore: avgScore
         };

         setGlobalStats(newStats);
         setProgressData(coursesList);

         // 3. Save to Cache
         localStorage.setItem(`progress_activity_${profile.id}`, JSON.stringify(activity));
         localStorage.setItem(`progress_data_${profile.id}`, JSON.stringify(coursesList));
         localStorage.setItem(`progress_stats_${profile.id}`, JSON.stringify(newStats));

      } catch (err) {
         console.error("Error fetching progress:", err);
      } finally {
         setLoading(false);
      }
   }, [profile, supabase]);

   useEffect(() => {
      if (profile) {
        // 1. Load from Cache
        const cachedActivity = localStorage.getItem(`progress_activity_${profile.id}`);
        const cachedProgress = localStorage.getItem(`progress_data_${profile.id}`);
        const cachedStats = localStorage.getItem(`progress_stats_${profile.id}`);

        if (cachedActivity) setActivityData(JSON.parse(cachedActivity));
        if (cachedProgress) setProgressData(JSON.parse(cachedProgress));
        if (cachedStats) {
          setGlobalStats(JSON.parse(cachedStats));
          setLoading(false);
        }

        fetchRealProgress();
      }
   }, [profile, fetchRealProgress]);

   const containerVariants = {
      hidden: { opacity: 0 },
      show: {
         opacity: 1,
         transition: { staggerChildren: 0.05 }
      }
   };

   const itemVariants = {
      hidden: { opacity: 0, y: 20 },
      show: { opacity: 1, y: 0 }
   };

   if (loading) {
      return (
         <div className="min-h-[70vh] flex flex-col items-center justify-center gap-6">
            <div className="relative">
               <Loader2 className="w-12 h-12 text-[var(--primary)] animate-spin" />
               <div className="absolute inset-0 bg-[var(--primary)]/20 blur-xl rounded-full animate-pulse" />
            </div>
            <div className="space-y-2 text-center">
               <p className="text-slate-900 dark:text-white font-black text-xl tracking-tight">جاري تحليل مسارك التعليمي</p>
               <p className="text-slate-400 text-sm font-medium">نقوم بمزامنة بياناتك مع السيرفر للحصول على أدق التفاصيل...</p>
            </div>
         </div>
      );
   }

   const hours = Math.floor(globalStats.totalMins / 60);
   const mins = Math.round(globalStats.totalMins % 60);

   return (
      <motion.div
         variants={containerVariants}
         initial={prefersReducedMotion ? false : "hidden"}
         animate={prefersReducedMotion ? undefined : "show"}
         className="space-y-6 pb-20 rtl text-right max-w-7xl mx-auto"
         dir="rtl"
      >
         {/* 🚀 Header & Global Mastery */}
         <div className="relative overflow-hidden bg-card rounded-3xl p-6 md:p-8 shadow-card-shadow border border-card-border">
            <div className="absolute -top-24 -left-24 w-64 h-64 bg-[var(--primary)]/5 blur-[100px] rounded-full" />
            <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
               <div className="space-y-4 flex-1 text-center md:text-right">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[var(--primary-soft)] dark:bg-[var(--primary)]/10 rounded-xl border border-[var(--primary-glow)] dark:border-indigo-800/30 text-[var(--primary)] text-[10px] font-black uppercase tracking-wider">
                     <Trophy className="w-3.5 h-3.5" /> تقرير الإنجاز الدراسي المباشر
                  </div>
                  <h1 className="text-3xl md:text-5xl font-black text-foreground tracking-tight leading-tight">
                     أداءك في <span className="text-[var(--primary)]">تطور مذهل</span> 🚀
                  </h1>
                  <p className="text-muted-foreground font-medium text-base max-w-xl">
                     رائع! لقد أنجزت <span className="font-black text-foreground">{globalStats.completedItems}</span> حصة من إجمالي <span className="font-black text-foreground">{globalStats.totalItems}</span>. استمر في هذا الزخم!
                  </p>
               </div>

               <div className="relative w-48 h-48 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90 drop-shadow-2xl">
                     <circle cx="96" cy="96" r="82" className="stroke-slate-50 dark:stroke-slate-900" strokeWidth="14" fill="none" />
                     <motion.circle
                        cx="96" cy="96" r="82"
                        className="stroke-[var(--primary)]"
                        strokeWidth="14"
                        fill="none"
                        strokeDasharray="515"
                        initial={prefersReducedMotion ? false : { strokeDashoffset: 515 }}
                        animate={{ strokeDashoffset: 515 - (515 * globalStats.totalProgress / 100) }}
                        transition={prefersReducedMotion ? { duration: 0 } : { duration: 2, ease: "circOut" }}
                        strokeLinecap="round"
                     />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center translate-y-1">
                     <span className="text-4xl font-black text-foreground tabular-nums tracking-tighter">{globalStats.totalProgress}%</span>
                     <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mt-0.5">معدل الإنجاز</span>
                  </div>
               </div>
            </div>
         </div>

         {/* 📊 High-Performance Stats Grid */}
         <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
               { label: "وقت التعليم", value: hours > 0 ? `${hours}س ${mins}د` : `${mins}د`, sub: "إجمالي المنصة", icon: Clock, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-500/10" },
               { label: "سلسلة النشاط", value: globalStats.streak, sub: "أيام متتالية", icon: Flame, color: "text-orange-500", bg: "bg-orange-50 dark:bg-orange-500/10" },
               { label: "دقة الاختبارات", value: `${globalStats.avgQuizScore}%`, sub: "الأداء العام", icon: Target, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-500/10" },
               { label: "دورات مكتملة", value: globalStats.certificates, sub: "احتراف كامل", icon: Award, color: "text-purple-500", bg: "bg-purple-50 dark:bg-purple-500/10" },
            ].map((stat, idx) => (
               <motion.div
                  key={idx}
                  variants={itemVariants}
                  className="p-5 bg-card rounded-2xl border border-card-border shadow-card-shadow hover:shadow-md transition-all group overflow-hidden relative"
               >
                  <div className={cn("inline-flex p-2.5 rounded-xl mb-4 transition-all group-hover:scale-110", stat.bg)}>
                     <stat.icon className={cn("w-5 h-5", stat.color)} />
                  </div>
                  <div>
                     <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest mb-1">{stat.label}</p>
                     <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-black text-foreground uppercase tabular-nums">{stat.value}</span>
                     </div>
                     <div className="flex items-center gap-1 mt-2">
                        <div className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                        <p className="text-[10px] font-bold text-muted-foreground">{stat.sub}</p>
                     </div>
                  </div>
               </motion.div>
            ))}
         </div>

         <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-6">
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                     <div className="w-1 h-6 bg-[var(--primary)] rounded-full" />
                     <h2 className="text-xl font-black text-foreground tracking-tight">تفاصيل تقدم الدورات</h2>
                  </div>
                  <Link href="/my-courses" className="text-[10px] font-black text-[var(--primary)] hover:underline flex items-center gap-1 group">
                     عرض كافة دوراتي <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </Link>
               </div>

               <div className="grid gap-4">
                  {progressData.length > 0 ? progressData.map((course, idx) => (
                     <motion.div
                        key={idx}
                        variants={itemVariants}
                        className="group p-5 bg-card rounded-2xl border border-card-border shadow-card-shadow hover:border-[var(--primary)]/30 hover:shadow-lg transition-all duration-300"
                     >
                        <div className="flex flex-col sm:flex-row items-center gap-6">
                           <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-sm shrink-0 relative group-hover:rotate-1 transition-transform">
                              <Image width={80} height={80} src={course.courses?.thumbnail_url || "/placeholder.jpg"} className="w-full h-full object-cover" alt={course.courses?.title || "صورة الكورس"} />
                              <div className="absolute inset-0 bg-black/10 group-hover:bg-transparent transition-colors" />
                           </div>
                           <div className="flex-1 space-y-3 w-full">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                 <div>
                                    <h3 className="text-lg font-black text-foreground mt-1 group-hover:text-[var(--primary)] transition-colors">{course.courses?.title}</h3>
                                 </div>
                                 <div className="text-left">
                                    <span className="text-2xl font-black text-[var(--primary)] tabular-nums">{course.percent}%</span>
                                 </div>
                              </div>

                              <div className="space-y-2.5">
                                 <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <motion.div
                                       initial={prefersReducedMotion ? false : { width: 0 }}
                                       animate={{ width: `${course.percent}%` }}
                                       className="h-full bg-[var(--primary)] shadow-[0_0_10px_rgba(var(--primary-rgb),0.3)]"
                                       transition={prefersReducedMotion ? { duration: 0 } : { duration: 1.5, ease: "circOut" }}
                                    />
                                 </div>
                                 <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground">
                                    <div className="flex items-center gap-1.5">
                                       <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                       <span>أنجزت {course.completed} من {course.total} حصة</span>
                                    </div>
                                    <div>
                                       {course.percent === 100 ? (
                                          <span className="text-emerald-500 flex items-center gap-1 font-black"><Award className="w-3.5 h-3.5" /> مكتمل بنجاح</span>
                                       ) : (
                                          <Link href={`/courses/${course.course_id}/learn`} className="text-[var(--primary)] flex items-center gap-1 hover:gap-2 transition-all font-black">استكمل التعلم <ChevronRight className="w-3 h-3 rotate-180" /></Link>
                                       )}
                                    </div>
                                 </div>
                              </div>
                           </div>
                        </div>
                     </motion.div>
                  )) : (
                     <div className="py-20 text-center bg-slate-50 dark:bg-slate-900/50 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                        <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <p className="text-slate-500 font-black">أنت غير مسجل في أي دورات حالياً</p>
                        <Link href="/courses" className="mt-4 inline-block bg-[var(--primary)] text-white px-6 py-2 rounded-xl font-black text-xs hover:scale-105 transition-transform">استعرض الدورات</Link>
                     </div>
                  )}
               </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
               <div className="bg-card rounded-3xl p-6 border border-card-border shadow-card-shadow space-y-6">
                  <div className="flex items-center justify-between">
                     <h3 className="text-lg font-black text-foreground tracking-tight">النشاط الأسبوعي</h3>
                     <Activity className="w-5 h-5 text-[var(--primary)]" />
                  </div>
                  <div className="flex items-end justify-between h-36 gap-2 px-1">
                     {activityData.map((h, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2">
                           <div className="w-full h-full flex flex-col justify-end min-h-[30%]">
                              <motion.div
                                 initial={prefersReducedMotion ? false : { height: 0 }}
                                 animate={{ height: `${Math.max(8, h)}%` }}
                                 transition={prefersReducedMotion ? { duration: 0 } : undefined}
                                 className={cn(
                                    "w-full rounded-t-lg transition-all duration-700 relative group",
                                    h > 0 ? "bg-[var(--primary)] shadow-lg shadow-[var(--primary)]/10" : "bg-slate-50 dark:bg-slate-800"
                                 )}
                              >
                                 <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[8px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-all font-black whitespace-nowrap z-20">
                                    {Math.round((h / 100) * 120)} دقيقة
                                 </div>
                              </motion.div>
                           </div>
                           <span className={cn("text-[9px] font-black", h > 0 ? "text-[var(--primary)]" : "text-slate-400")}>{dayNames [i]}</span>
                        </div>
                     ))}
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700/30">
                     <div className="flex gap-3">
                        <Medal className="w-5 h-5 text-amber-500 shrink-0" />
                        <p className="text-[10px] font-bold text-slate-500 leading-relaxed italic">
                           &quot;أنت في المسار الصحيح! متابعة نشاطك اليومي بشكل منتظم هو سر التفوق الدراسي.&quot;
                        </p>
                     </div>
                  </div>
               </div>

               <div className="bg-[#120E36] rounded-3xl p-6 text-white relative overflow-hidden group shadow-xl">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--primary)]/10 rounded-full blur-[60px]" />
                  <div className="relative z-10 space-y-6">
                     <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-[var(--primary)] rounded-2xl flex items-center justify-center text-white rotate-3 group-hover:rotate-6 transition-transform shadow-lg">
                           <BrainCircuit className="w-6 h-6" />
                        </div>
                        <div>
                           <h4 className="text-lg font-black">جاهز للمستوى التالي؟</h4>
                           <p className="text-[8px] font-black text-white/40 uppercase tracking-widest mt-0.5">أكاديمية مستر أحمد سامي</p>
                        </div>
                     </div>
                     <p className="text-xs font-medium leading-relaxed text-white/70">
                        كل حصة تنهيها تمنحك نقاط خبرة جديدة وتقربك من الحصول على شهادة التميز الأكاديمي. استمر في البناء!
                     </p>
                     <Button className="w-full h-11 bg-white text-slate-900 hover:bg-slate-100 font-black rounded-xl transition-all text-xs border-none">
                        نظام المكافآت الجديد
                     </Button>
                  </div>
               </div>
            </div>
         </div>
      </motion.div>
   );
}
