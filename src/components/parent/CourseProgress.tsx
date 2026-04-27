"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { 
  ChevronDown, 
  PlayCircle, 
  CheckCircle2, 
  Clock, 
  BookOpen, 
  TrendingUp,
  Layout
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Lesson {
  id: string;
  title: string;
  progress: number;
  date: string;
  isCompleted: boolean;
}

interface Course {
  id: string;
  title: string;
  thumbnail: string;
  totalLessons: number;
  completedLessons: number;
  lastActivity: string;
  lastLessonTitle: string;
  lessons: Lesson[];
}

interface CourseProgressProps {
  courses: Course[];
}

export function CourseProgress({ courses }: CourseProgressProps) {
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);

  const getProgressColor = (percent: number) => {
    if (percent < 30) return "bg-rose-500";
    if (percent < 70) return "bg-amber-500";
    return "bg-emerald-500";
  };

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex items-center justify-between px-2">
         <h3 className="text-xl font-black text-white flex items-center gap-3">
            المستوى الدراسي والتقدم <TrendingUp className="w-5 h-5 text-amber-500" />
         </h3>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {courses.map((course) => {
          const progressPercent = Math.round((course.completedLessons / course.totalLessons) * 100) || 0;
          
          return (
            <div key={course.id} className="bg-slate-900 border border-slate-800 rounded-[2.5rem] overflow-hidden group hover:border-amber-500/20 transition-all duration-300">
               <div className="p-8 md:p-10">
                  <div className="flex flex-col md:flex-row gap-8">
                     <div className="w-full md:w-48 h-32 rounded-3xl overflow-hidden bg-slate-800 shrink-0 relative">
                        {course.thumbnail ? <Image src={course.thumbnail} width={200} height={120} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" alt="" /> : <BookOpen className="w-12 h-12 text-slate-700 m-10" />}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 to-transparent" />
                     </div>
                     
                     <div className="flex-1 space-y-4">
                        <div className="flex items-start justify-between gap-4">
                           <div className="space-y-1">
                              <h4 className="text-xl font-black text-white tracking-tight">{course.title}</h4>
                              <p className="font-bold text-slate-500 text-sm flex items-center gap-2">
                                 <Clock className="w-4 h-4" /> آخر نشاط: {course.lastActivity}
                              </p>
                           </div>
                           <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                              <svg className="w-full h-full transform -rotate-90">
                                 <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-slate-800" />
                                 <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" 
                                    strokeDasharray={175.9} 
                                    strokeDashoffset={175.9 - (progressPercent / 100) * 175.9} 
                                    className={cn("transition-all duration-1000", progressPercent < 30 ? "text-rose-500" : progressPercent < 70 ? "text-amber-500" : "text-emerald-500")}
                                 />
                              </svg>
                              <span className="absolute text-[10px] font-black text-white">{progressPercent}%</span>
                           </div>
                        </div>

                        <div className="space-y-2">
                           <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-500">
                              <span>المستوى الحالي</span>
                              <span>{course.completedLessons} من {course.totalLessons} دروس</span>
                           </div>
                           <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                              <motion.div 
                                 initial={{ width: 0 }} 
                                 animate={{ width: `${progressPercent}%` }} 
                                 className={cn("h-full transition-all duration-1000", getProgressColor(progressPercent))} 
                              />
                           </div>
                        </div>

                        <div className="flex items-center gap-4 pt-2">
                           <div className="px-4 py-2 bg-slate-800 rounded-2xl flex items-center gap-3">
                              <PlayCircle className="w-4 h-4 text-amber-500" />
                              <div className="text-right">
                                 <p className="text-[8px] font-bold text-slate-500 uppercase tracking-widest leading-none mb-1">آخر درس تم مشاهدته</p>
                                 <p className="text-[11px] font-black text-white leading-none">{course.lastLessonTitle || "لم يبدأ بعد"}</p>
                              </div>
                           </div>
                           <Button 
                              onClick={() => setExpandedCourse(expandedCourse === course.id ? null : course.id)}
                              variant="ghost" 
                              className="mr-auto h-12 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-black text-xs gap-2"
                           >
                              التفاصيل <ChevronDown className={cn("w-4 h-4 transition-transform", expandedCourse === course.id ? "rotate-180" : "")} />
                           </Button>
                        </div>
                     </div>
                  </div>
               </div>

               <AnimatePresence>
                  {expandedCourse === course.id && (
                     <motion.div 
                        initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
                        className="overflow-hidden border-t border-slate-800 bg-slate-950/30"
                     >
                        <div className="p-8 space-y-3">
                           <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-6 flex items-center gap-2">فهرس المحاضرات والتقدم <Layout className="w-3 h-3" /></h5>
                           <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {course.lessons.map((lesson) => (
                                 <div key={lesson.id} className="flex items-center justify-between p-4 bg-slate-900 border border-slate-800 rounded-2xl group/lesson hover:border-slate-700 transition-all">
                                    <div className="flex items-center gap-4">
                                       {lesson.isCompleted ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <PlayCircle className="w-5 h-5 text-slate-600" />}
                                       <div className="text-right">
                                          <p className={cn("text-xs font-black", lesson.isCompleted ? "text-white" : "text-slate-400")}>{lesson.title}</p>
                                          <p className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-widest leading-none mb-1">شوهد {lesson.progress}%</p>
                                          <p className="text-[8px] font-bold text-slate-600 uppercase tracking-widest leading-none">{lesson.date}</p>
                                       </div>
                                    </div>
                                 </div>
                              ))}
                           </div>
                        </div>
                     </motion.div>
                  )}
               </AnimatePresence>
            </div>
          );
        })}

        {courses.length === 0 && (
          <div className="py-20 text-center bg-slate-900 border border-slate-800 border-dashed rounded-[3rem] opacity-30">
             <Layout className="w-12 h-12 text-slate-600 mx-auto mb-3" />
             <p className="font-black text-slate-400 text-xs">لا توجد كورسات مشتركة حالياً</p>
          </div>
        )}
      </div>
    </div>
  );
}
