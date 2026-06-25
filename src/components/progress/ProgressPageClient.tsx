"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/components/providers/LanguageContext";
import {
   Trophy, Award, Target, Flame, Clock, CheckCircle2, ChevronRight, BookOpen,
   Activity, Medal, Loader2, ArrowUpRight, BrainCircuit, PlayCircle, BarChart3,
   TrendingUp, Zap, Star, ShieldCheck, Timer, History, Sparkles, GraduationCap,
   Download, HelpCircle, FileText, MousePointer2, Settings2
} from "lucide-react";
import { motion, useReducedMotion, AnimatePresence, Variants } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { readClientCache, writeClientCache, buildScopedCacheKey } from "@/lib/client-cache";
import { getProgressDataAction, ProgressPayload, invalidateProgressCache } from "@/app/actions/progress";
import { RefreshCw } from "lucide-react";

const dayNames = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

export function ProgressPageClient({ initialData }: { initialData: ProgressPayload | null }) {
   useLanguage();
   const { profile } = useAuth();
   const prefersReducedMotion = useReducedMotion();

   const [loading, setLoading] = useState(!initialData);
   const [data, setData] = useState<ProgressPayload | null>(initialData);
   const [refreshing, setRefreshing] = useState(false);

   const cacheKey = profile?.id ? buildScopedCacheKey("progress-v3", profile.id) : "";

   const fetchRealProgress = useCallback(async (isSilent: boolean) => {
      if (!profile) return;
      if (!isSilent) setLoading(true);
      else setRefreshing(true);

      try {
         const payload = await getProgressDataAction();
         if (payload) {
            setData(payload);
            writeClientCache(cacheKey, payload);
         }
      } catch (err) {
         console.error("Error fetching progress:", err);
      } finally {
         setLoading(false);
         setRefreshing(false);
      }
   }, [profile, cacheKey]);

   useEffect(() => {
      if (!profile) return;
      if (initialData) {
         setData(initialData);
         writeClientCache(cacheKey, initialData);
         setLoading(false);
      } else {
         const cached = readClientCache<ProgressPayload>(cacheKey, 300 * 1000); // 5 min cache
         if (cached.data) {
            setData(cached.data);
            setLoading(false);
         } else {
            void fetchRealProgress(false);
         }
      }
   }, [profile, initialData, fetchRealProgress, cacheKey]);

   if (loading || !data) {
      return (
         <div className="min-h-[80vh] flex flex-col items-center justify-center gap-8 px-4">
            <div className="relative">
               <div className="w-20 h-20 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
               <Award className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 text-primary" />
            </div>
            <div className="space-y-2 text-center">
               <h2 className="text-xl font-black text-foreground">جاري تحديث بياناتك...</h2>
               <p className="text-xs text-muted-foreground font-medium">نقوم بمزامنة أحدث إنجازاتك الدراسية</p>
            </div>
         </div>
      );
   }

   const { globalStats, activityData, progressData, recentActivity } = data;
   const hours = Math.floor(globalStats.totalMins / 60);
   const mins = Math.round(globalStats.totalMins % 60);

   const containerVariants: Variants = {
      hidden: { opacity: 0 },
      show: { opacity: 1, transition: { staggerChildren: 0.05 } }
   };

   const cardVariants: Variants = {
      hidden: { opacity: 0, scale: 0.98, y: 10 },
      show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } }
   };

   return (
      <motion.div
         variants={containerVariants}
         initial="hidden"
         animate="show"
         className="space-y-6 pb-20 text-right max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4"
         dir="rtl"
      >
         {/* ─── Compact Premium Header ─── */}
         <div className="relative overflow-hidden bg-slate-900 dark:bg-slate-900 rounded-[2rem] p-6 md:p-10 text-white shadow-2xl">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary/20 blur-[100px] rounded-full -mr-32 -mt-32" />
            <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-[0.03]" />

            <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
               <div className="space-y-4 flex-1">
                  <div className="flex items-center gap-3">
                     <div className="px-3 py-1 bg-white/10 backdrop-blur-md rounded-xl border border-white/10 text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                        <Sparkles className="w-3 h-3 text-primary" /> داشبورد التميز الذكي
                     </div>
                  </div>
                  
                  <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
                     مسارك التعليمي <br/>
                     <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-indigo-400 to-primary animate-gradient">في قمة التطور</span>
                  </h1>
                  
                  <p className="text-slate-400 font-medium text-sm max-w-xl leading-relaxed">
                     أهلاً بك مجدداً! أنت الآن في المستوى المتميز بإنجاز <span className="text-white font-bold">{globalStats.totalProgress}%</span>. 
                     لقد جمعت حتى الآن <span className="text-primary font-black">{globalStats.experience.toLocaleString()} نقطة خبرة</span>.
                  </p>

                  <div className="flex flex-wrap gap-3 pt-2">
                     <Button 
                        size="sm"
                        onClick={async () => {
                           if (profile?.id) {
                              setRefreshing(true);
                              await invalidateProgressCache(profile.id);
                              await fetchRealProgress(false);
                           }
                        }}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-black h-11 rounded-1.5xl px-6 shadow-lg shadow-primary/20 flex gap-2"
                     >
                        <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
                        تحديث سريع
                     </Button>
                     <Button 
                        variant="outline"
                        size="sm"
                        className="bg-white/5 border-white/10 hover:bg-white/10 text-white font-black h-11 rounded-1.5xl px-6 backdrop-blur-md"
                     >
                        <Download className="w-4 h-4 ml-2" /> سجل المحاضرات
                     </Button>
                  </div>
               </div>

               <div className="relative shrink-0 scale-90 md:scale-100">
                  <div className="absolute inset-0 bg-primary blur-[40px] opacity-10 rounded-full animate-pulse" />
                  <div className="relative w-48 h-48 md:w-56 md:h-56 flex items-center justify-center">
                     <svg className="w-full h-full -rotate-90">
                        <circle cx="50%" cy="50%" r="42%" className="stroke-white/5" strokeWidth="10" fill="none" />
                        <motion.circle
                           cx="50%" cy="50%" r="42%"
                           className="stroke-primary"
                           strokeWidth="10"
                           fill="none"
                           strokeDasharray="1000"
                           initial={{ strokeDashoffset: 1000 }}
                           animate={{ strokeDashoffset: 1000 - (1000 * globalStats.totalProgress / 100) }}
                           transition={{ duration: 2, ease: "circOut" }}
                           strokeLinecap="round"
                        />
                     </svg>
                     <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <div className="flex items-baseline justify-center">
                           <span className="text-4xl md:text-5xl font-black tabular-nums">{globalStats.totalProgress}</span>
                           <span className="text-lg font-black ml-0.5">%</span>
                        </div>
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mt-1">التقدم العام</span>
                     </div>
                  </div>
               </div>
            </div>
         </div>

         {/* ─── Compact Stats Row ─── */}
         <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
               { label: "وقت التعلم", value: hours > 0 ? `${hours}س ${mins}د` : `${mins}د`, icon: Clock, color: "text-blue-500", bg: "bg-blue-500/5", desc: "إجمالي الساعات" },
               { label: "سلسلة النشاط", value: `${globalStats.streak} يوم`, icon: Flame, color: "text-orange-500", bg: "bg-orange-500/5", desc: "استمرارية رائعة" },
               { label: "متوسط الدرجات", value: `${globalStats.avgQuizScore}%`, icon: Target, color: "text-emerald-500", bg: "bg-emerald-500/5", desc: "دقة مرتفعة" },
               { label: "الخبرة المكتسبة", value: globalStats.experience.toLocaleString(), icon: Zap, color: "text-purple-500", bg: "bg-purple-500/5", desc: "XP Points" },
            ].map((stat, idx) => (
               <motion.div
                  key={idx}
                  variants={cardVariants}
                  className="p-5 bg-card rounded-[1.8rem] border border-card-border shadow-sm hover:shadow-md transition-all flex items-center gap-4"
               >
                  <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0", stat.bg, stat.color)}>
                     <stat.icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                     <p className="text-[10px] font-bold text-muted-foreground uppercase mb-0.5">{stat.label}</p>
                     <h3 className="text-xl font-black text-foreground truncate tabular-nums">{stat.value}</h3>
                  </div>
               </motion.div>
            ))}
         </div>

         <div className="grid lg:grid-cols-12 gap-6">
            {/* ─── Column Left ─── */}
            <div className="lg:col-span-8 space-y-6">
               
               {/* Last Watched & Next Step Section */}
               <div className="grid md:grid-cols-2 gap-4">
                  <motion.div variants={cardVariants} className="bg-card rounded-[2rem] p-6 border border-card-border shadow-sm flex flex-col justify-between overflow-hidden relative">
                     <div className="absolute top-0 left-0 w-24 h-24 bg-primary/5 rounded-full blur-2xl" />
                     <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3">
                           <div className="w-9 h-9 bg-rose-500/10 rounded-xl flex items-center justify-center text-rose-500">
                              <PlayCircle className="w-5 h-5" />
                           </div>
                           <h4 className="text-sm font-black">آخر ما شاهدته</h4>
                        </div>
                     </div>

                     {globalStats.lastWatched ? (
                        <div className="space-y-4">
                           <div className="space-y-1">
                              <h5 className="text-md font-black text-foreground leading-tight line-clamp-1">{globalStats.lastWatched.lessonTitle}</h5>
                              <p className="text-[10px] text-muted-foreground font-medium line-clamp-1">{globalStats.lastWatched.courseTitle}</p>
                           </div>
                           <div className="flex items-center justify-between pt-2">
                              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-bold">
                                 <Timer className="w-3.5 h-3.5" />
                                 {new Date(globalStats.lastWatched.at).toLocaleDateString("ar-EG")}
                              </div>
                              <Link href={globalStats.lastWatched.courseId ? `/courses/${globalStats.lastWatched.courseId}/learn` : "/my-courses"}>
                                 <Button variant="ghost" size="sm" className="h-8 text-[10px] font-black text-primary hover:bg-primary/5 rounded-lg group">
                                    أكمل الآن <ArrowUpRight className="w-3 h-3 mr-1 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                                 </Button>
                              </Link>
                           </div>
                        </div>
                     ) : (
                        <p className="text-xs text-slate-400 italic">ابدأ بمشاهدة الدروس لمتابعة تقدمك</p>
                     )}
                  </motion.div>

                  <motion.div variants={cardVariants} className="bg-gradient-to-br from-indigo-600 to-primary rounded-[2rem] p-6 text-white shadow-xl flex flex-col justify-between relative overflow-hidden">
                     <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-[0.05]" />
                     <div className="relative z-10 flex items-center gap-3 mb-6">
                        <div className="w-9 h-9 bg-white/20 backdrop-blur-md rounded-xl flex items-center justify-center">
                           <Sparkles className="w-5 h-5" />
                        </div>
                        <h4 className="text-sm font-black">نصيحة المنصة</h4>
                     </div>
                     <p className="relative z-10 text-[11px] font-bold leading-relaxed opacity-90">
                        &quot;أظهرت البيانات أن الطلاب الذين يشاهدون 3 محاضرات أسبوعياً يحصلون على درجات أعلى بنسبة 40% في الاختبارات النهائية.&quot;
                     </p>
                     <div className="relative z-10 mt-6 pt-4 border-t border-white/10 flex items-center justify-between">
                        <span className="text-[10px] font-black">المهمة التالية: كويز الوحدة 1</span>
                        <Button size="sm" className="h-7 bg-white text-primary hover:bg-white/90 text-[9px] font-black rounded-lg px-3">انطلق</Button>
                     </div>
                  </motion.div>
               </div>

               {/* Course Mastery Section - More Compact */}
               <div className="space-y-4">
                  <div className="flex items-center justify-between px-2">
                     <h3 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                        <div className="w-1 h-5 bg-primary rounded-full" />
                        إتقان المواد الدراسية
                     </h3>
                  </div>

                  <div className="grid gap-3">
                     {progressData.length > 0 ? progressData.map((course, idx) => (
                        <motion.div
                           key={idx}
                           variants={cardVariants}
                           className="group p-4 bg-card rounded-2.5xl border border-card-border shadow-sm hover:border-primary/20 transition-all"
                        >
                           <div className="flex items-center gap-5">
                              <div className="w-14 h-14 rounded-xl overflow-hidden shadow-md relative shrink-0">
                                 <Image width={56} height={56} src={course.course?.thumbnail_url || "/placeholder.jpg"} className="w-full h-full object-cover" alt="Course" />
                              </div>
                              
                              <div className="flex-1 min-w-0">
                                 <div className="flex items-start justify-between mb-2 gap-2">
                                    <div className="min-w-0">
                                       <span className="text-[9px] font-black text-primary bg-primary/5 px-2 py-0.5 rounded-md uppercase tracking-widest">{course.course?.subject || "مادة دراسية"}</span>
                                       <h4 className="text-sm font-black text-foreground truncate group-hover:text-primary transition-colors mt-0.5">{course.course?.title}</h4>
                                    </div>
                                    <div className="text-right shrink-0">
                                       <span className="text-lg font-black text-primary tabular-nums tracking-tighter">%{course.percent}</span>
                                       <p className="text-[8px] font-bold text-slate-400 uppercase">إنجاز كلي</p>
                                    </div>
                                 </div>

                                 <div className="relative pt-1">
                                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800/50 rounded-full overflow-hidden">
                                       <motion.div
                                          initial={{ width: 0 }}
                                          animate={{ width: `${course.percent}%` }}
                                          className="h-full bg-primary rounded-full shadow-[0_0_8px_rgba(var(--primary-rgb),0.3)]"
                                          transition={{ duration: 1.2, ease: "circOut" }}
                                       />
                                    </div>
                                    <div className="flex items-center justify-between text-[9px] font-bold text-muted-foreground mt-2">
                                       <span className="flex items-center gap-1.5 mb-1"><CheckCircle2 className="w-3 h-3 text-emerald-500" /> {course.completed} درس مكتمل</span>
                                       <span>{course.total} درس إجمالي</span>
                                    </div>
                                 </div>
                              </div>
                           </div>
                        </motion.div>
                     )) : (
                        <div className="py-12 text-center bg-slate-50 dark:bg-slate-900/50 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                           <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                           <p className="text-sm font-black text-slate-500">لا توجد اشتراكات نشطة حالياً</p>
                        </div>
                     )}
                  </div>
               </div>

               {/* Quiz Performance Analytics - Enhanced & Compact */}
               <motion.div variants={cardVariants} className="bg-card rounded-[2rem] p-6 border border-card-border shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                     <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-500">
                           <BarChart3 className="w-5 h-5" />
                        </div>
                        <h3 className="text-md font-black">تحليل الاختبارات</h3>
                     </div>
                  </div>

                  <div className="grid md:grid-cols-4 gap-4">
                     <div className="md:col-span-1 space-y-3">
                        <div className="p-4 bg-emerald-500/5 rounded-2.5xl border border-emerald-500/10 text-center">
                           <p className="text-[9px] font-black text-emerald-600/70 uppercase mb-1">أعلى درجة</p>
                           <p className="text-3xl font-black text-emerald-600 tracking-tighter">%{globalStats.quizStats.highest}</p>
                        </div>
                        <div className="p-4 bg-rose-500/5 rounded-2.5xl border border-rose-500/10 text-center">
                           <p className="text-[9px] font-black text-rose-600/70 uppercase mb-1">أدنى درجة</p>
                           <p className="text-3xl font-black text-rose-600 tracking-tighter">%{globalStats.quizStats.lowest}</p>
                        </div>
                     </div>

                     <div className="md:col-span-3 p-5 bg-slate-50/50 dark:bg-slate-900/50 rounded-[2rem] border border-slate-100 dark:border-white/5 h-48 flex flex-col">
                        <div className="flex items-center justify-between mb-4">
                           <p className="text-[9px] font-black text-muted-foreground uppercase">منحنى أداء آخر 10 اختبارات</p>
                           <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                        </div>
                        
                        <div className="flex-1 flex items-end justify-between gap-2 px-1">
                           {globalStats.performanceTrend.length > 0 ? globalStats.performanceTrend.map((score, i) => (
                              <div key={i} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                                 <motion.div 
                                    initial={{ height: 0 }}
                                    animate={{ height: `${Math.max(8, score)}%` }}
                                    transition={{ delay: i * 0.05, duration: 0.8 }}
                                    className={cn(
                                       "w-full rounded-t-lg transition-all relative",
                                       score >= 85 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-rose-500"
                                    )}
                                 >
                                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[8px] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-all font-black">
                                       %{score}
                                    </div>
                                 </motion.div>
                              </div>
                           )) : (
                              <div className="flex-1 flex items-center justify-center text-slate-400 text-[10px] italic">لا توجد بيانات كافية حالياً</div>
                           )}
                        </div>
                        <div className="flex justify-between px-1 mt-2">
                           <span className="text-[8px] font-bold text-slate-400 uppercase">الأقدم</span>
                           <span className="text-[8px] font-bold text-slate-400 uppercase">الأحدث</span>
                        </div>
                     </div>
                  </div>
               </motion.div>

            </div>

            {/* ─── Column Right ─── */}
            <div className="lg:col-span-4 space-y-6">
               
               {/* Activity Heatmap - Compact Bar */}
               <motion.div variants={cardVariants} className="bg-card rounded-[2rem] p-6 border border-card-border shadow-sm">
                  <div className="flex items-center justify-between mb-8">
                     <h3 className="text-sm font-black">نشاطك الأسبوعي</h3>
                     <Activity className="w-4 h-4 text-orange-500" />
                  </div>

                  <div className="flex items-end justify-between h-32 gap-2 px-1">
                     {activityData.map((val, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                           <div className="w-full flex flex-col justify-end bg-slate-100 dark:bg-slate-800/50 rounded-lg overflow-hidden h-full relative group">
                              <motion.div
                                 initial={{ height: 0 }}
                                 animate={{ height: `${Math.max(4, val)}%` }}
                                 className={cn(
                                    "w-full transition-all duration-500",
                                    val > 80 ? "bg-primary" : val > 40 ? "bg-primary/70" : val > 0 ? "bg-primary/40" : "bg-transparent"
                                 )}
                              />
                              <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[8px] p-1 rounded opacity-0 group-hover:opacity-100 transition-all font-black whitespace-nowrap z-20">
                                 {Math.round((val/100)*120)} دقيقة
                              </div>
                           </div>
                           <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">
                              {dayNames[i].substring(0, 3)}
                           </span>
                        </div>
                     ))}
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/5 space-y-2">
                     <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="text-muted-foreground">متوسط تركيزك الأسبوعي</span>
                        <span className="text-primary font-black">82%</span>
                     </div>
                  </div>
               </motion.div>

               {/* Achievement Card - Sleeker */}
               <motion.div variants={cardVariants} className="bg-[#120E36] rounded-[2.5rem] p-7 text-white relative overflow-hidden shadow-xl">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-primary/20 rounded-full blur-2xl" />
                  <div className="relative z-10">
                     <div className="flex items-center gap-3 mb-6">
                        <div className="w-11 h-11 bg-white/10 backdrop-blur-xl rounded-2xl flex items-center justify-center text-white border border-white/10">
                           <Medal className="w-5 h-5 text-amber-400" />
                        </div>
                        <h4 className="text-md font-black">خزينة الإنجازات</h4>
                     </div>

                     <div className="space-y-3">
                        {[
                           { name: "البطل المتواصل", desc: "7 أيام نشاط", icon: Flame, color: "text-orange-400", done: globalStats.streak >= 7 },
                           { name: "الشهادة الذهبية", desc: "أنهيت مادة دراسية", icon: GraduationCap, color: "text-amber-400", done: globalStats.certificates > 0 },
                           { name: "خبير الاختبارات", desc: "10 اختبارات مكتملة", icon: Target, color: "text-indigo-400", done: globalStats.quizStats.total >= 10 },
                        ].map((ach, i) => (
                           <div key={i} className={cn("p-3 rounded-2xl border transition-all flex items-center gap-3", ach.done ? "bg-white/10 border-white/10" : "bg-black/20 border-white/5 opacity-40")}>
                              <div className={cn("p-2.5 rounded-xl bg-black/30", ach.color)}>
                                 <ach.icon className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                 <h5 className="text-[11px] font-black">{ach.name}</h5>
                                 <p className="text-[8px] text-white/50">{ach.desc}</p>
                              </div>
                              {ach.done && <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />}
                           </div>
                        ))}
                     </div>
                     <Button className="w-full h-10 mt-6 bg-white text-slate-900 hover:bg-white/90 font-black rounded-xl text-[10px]">عرض كافة الجوائز</Button>
                  </div>
               </motion.div>

               {/* Recent Activity Mini Timeline */}
               <motion.div variants={cardVariants} className="space-y-4">
                  <h3 className="text-md font-black flex items-center gap-2 px-1">
                     <History className="w-4 h-4 text-primary" /> سجل التعلم
                  </h3>
                  
                  <div className="space-y-3 relative before:absolute before:right-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-white/5">
                     {recentActivity.length > 0 ? recentActivity.map((act, i) => (
                        <div key={i} className="relative pr-9 group">
                           <div className={cn(
                              "absolute right-3 top-4 w-2.5 h-2.5 rounded-full border-2 border-card z-10 shadow-sm transition-transform group-hover:scale-125",
                              act.type === 'lesson' ? "bg-blue-500" : "bg-emerald-500"
                           )} />
                           <div className="p-3 bg-card rounded-2xl border border-card-border shadow-sm group-hover:shadow-md transition-all">
                              <p className="text-[8px] font-bold text-slate-400 mb-0.5">{new Date(act.at).toLocaleDateString("ar-EG")}</p>
                              <h5 className="text-[11px] font-black text-foreground truncate group-hover:text-primary transition-colors">{act.title}</h5>
                           </div>
                        </div>
                     )) : (
                        <p className="text-center text-[10px] text-slate-400 italic">لا توجد أنشطة مؤخراً</p>
                     )}
                  </div>
               </motion.div>

               {/* Quick Support & More Stats */}
               <motion.div variants={cardVariants} className="bg-card rounded-3xl p-5 border border-card-border space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                     <div className="p-3 bg-slate-50 dark:bg-white/5 rounded-2xl text-center">
                        <p className="text-[8px] font-black text-muted-foreground uppercase mb-1">شهادات حقيقية</p>
                        <p className="text-lg font-black">{globalStats.certificates}</p>
                     </div>
                     <div className="p-3 bg-slate-50 dark:bg-white/5 rounded-2xl text-center">
                        <p className="text-[8px] font-black text-muted-foreground uppercase mb-1">اختبارات منفذة</p>
                        <p className="text-lg font-black">{globalStats.quizStats.total}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl">
                     <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-500"><HelpCircle className="w-4 h-4" /></div>
                     <div className="min-w-0">
                        <p className="text-[10px] font-black">الدعم الأكاديمي</p>
                        <p className="text-[8px] text-muted-foreground truncate">احصل على مساعدة فورية في المنهج</p>
                     </div>
                     <ChevronRight className="w-4 h-4 text-slate-300 mr-auto rotate-180" />
                  </div>
               </motion.div>

            </div>
         </div>
      </motion.div>
   );
}
