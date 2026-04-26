"use client";

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ChevronDown, 
  ChevronUp, 
  Clock, 
  PlayCircle, 
  Calendar,
  CheckCircle2,
  BookOpen
} from 'lucide-react';
import { cn } from "@/lib/utils";

interface Session {
  id: string;
  type: string;
  duration: number;
  time: string;
  course: string;
}

interface Lesson {
  id: string;
  title: string;
  course: string;
  progress: number;
  date: string;
}

interface DayActivity {
  date: string;
  totalMinutes: number;
  sessions: Session[];
  lessons: Lesson[];
}

interface ActivityTimelineProps {
  activities: DayActivity[];
}

export function ActivityTimeline({ activities }: ActivityTimelineProps) {
  const [expandedDay, setExpandedDay] = useState<string | null>(activities[0]?.date || null);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const today = new Date().toISOString().split('T')[0];
    if (dateStr === today) return "اليوم";
    return d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'short' });
  };

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between px-2">
         <h3 className="text-xl font-black text-white flex items-center gap-2">
            آخر النشاطات <Calendar className="w-5 h-5 text-amber-500" />
         </h3>
         <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">عرض آخر ٧ أيام</p>
      </div>

      <div className="space-y-3">
        {activities.map((day) => (
          <div key={day.date} className="bg-slate-900 border border-slate-800 rounded-[2rem] overflow-hidden transition-all duration-300">
            <button 
              onClick={() => setExpandedDay(expandedDay === day.date ? null : day.date)}
              className="w-full p-6 flex items-center justify-between hover:bg-slate-800/30 transition-colors"
            >
              <div className="flex items-center gap-6">
                <div className="text-right">
                   <p className="text-sm font-black text-white">{formatDate(day.date)}</p>
                   <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">{day.date}</p>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[10px] font-black">
                   <Clock className="w-3.5 h-3.5" />
                   {day.totalMinutes} دقيقة
                </div>
              </div>
              <div className={cn("transition-transform duration-300", expandedDay === day.date ? "rotate-180" : "")}>
                <ChevronDown className="w-5 h-5 text-slate-500" />
              </div>
            </button>

            <AnimatePresence>
              {expandedDay === day.date && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden bg-slate-950/50"
                >
                  <div className="p-8 space-y-8">
                     {/* Focus Sessions */}
                     {day.sessions.length > 0 && (
                        <div className="space-y-4">
                           <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">جلسات التركيز <div className="h-px flex-1 bg-slate-800" /></h4>
                           <div className="space-y-3">
                              {day.sessions.map((session) => (
                                 <div key={session.id} className="flex items-center justify-between p-4 bg-slate-900/50 rounded-2xl border border-slate-800">
                                    <div className="flex items-center gap-4">
                                       <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                                          <Clock className="w-5 h-5" />
                                       </div>
                                       <div>
                                          <p className="text-sm font-black text-white">{session.type === 'focus' ? 'جلسة تركيز' : 'إستراحة'}</p>
                                          <div className="flex items-center gap-2 mt-1">
                                             <span className="text-[10px] font-bold text-slate-500 bg-slate-800 px-2 py-0.5 rounded-md">{session.course}</span>
                                             <span className="text-[10px] font-bold text-slate-400">{session.time}</span>
                                          </div>
                                       </div>
                                    </div>
                                    <div className="text-sm font-black text-white">{session.duration} د</div>
                                 </div>
                              ))}
                           </div>
                        </div>
                     )}

                     {/* Lesson Progress */}
                     {day.lessons.length > 0 && (
                        <div className="space-y-4">
                           <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">الدروس المذاكرة <div className="h-px flex-1 bg-slate-800" /></h4>
                           <div className="space-y-3">
                              {day.lessons.map((lesson) => (
                                 <div key={lesson.id} className="flex items-center justify-between p-4 bg-slate-900/50 rounded-2xl border border-slate-800">
                                    <div className="flex items-center gap-4">
                                       <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500">
                                          <PlayCircle className="w-5 h-5" />
                                       </div>
                                       <div>
                                          <p className="text-sm font-black text-white">{lesson.title}</p>
                                          <p className="text-[10px] font-bold text-slate-400 mt-1">{lesson.course}</p>
                                       </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                       <div className="text-[10px] font-black text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                                          {lesson.progress}%
                                       </div>
                                       {lesson.progress >= 90 && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                                    </div>
                                 </div>
                              ))}
                           </div>
                        </div>
                     )}

                     {day.sessions.length === 0 && day.lessons.length === 0 && (
                        <div className="py-10 text-center opacity-40">
                           <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                           <p className="font-black text-slate-400 text-xs">لا يوجد نشاط مسجل لهذا اليوم</p>
                        </div>
                     )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
}
