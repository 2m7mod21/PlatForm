"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Trophy, Crown, Star, Clock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import Image from "next/image";
import type { LeaderboardStudent } from "@/lib/dashboard-types";

type LeaderboardProps = {
  students: LeaderboardStudent[];
  nextUpdateAt?: string;
};

export function Leaderboard({ students, nextUpdateAt }: LeaderboardProps) {
  const [timeLeft, setTimeLeft] = useState<string>("00:00:00");
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // If nextUpdateAt is missing, we calculate a fallback target (next midnight Cairo time)
    let targetTime: number;
    
    if (nextUpdateAt) {
      targetTime = new Date(nextUpdateAt).getTime();
    } else {
      // Fallback: Next Midnight Cairo (approx 21:00 UTC)
      const now = new Date();
      const fallback = new Date();
      fallback.setUTCHours(21, 0, 0, 0);
      if (fallback <= now) fallback.setUTCDate(fallback.getUTCDate() + 1);
      targetTime = fallback.getTime();
    }

    const calculateTime = () => {
      const now = new Date().getTime();
      const diff = targetTime - now;

      if (diff <= 0) {
        setTimeLeft("00:00:00");
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const h = hours.toString().padStart(2, "0");
      const m = minutes.toString().padStart(2, "0");
      const s = seconds.toString().padStart(2, "0");

      setTimeLeft(`${h}:${m}:${s}`);
    };

    calculateTime();
    intervalRef.current = setInterval(calculateTime, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [nextUpdateAt]);

  if (!students || students.length === 0) return null;

  return (
    <div className="w-full bg-white dark:bg-slate-900/60 backdrop-blur-md rounded-[2rem] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xl shadow-slate-200/50 dark:shadow-none">
      <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20 shadow-inner">
            <Trophy className="w-4.5 h-4.5 text-amber-500" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">لوحة المتفوقين</h3>
            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">أفضل 5 طلاب</p>
          </div>
        </div>
        
        <div className="flex flex-col items-end gap-1">
          <span className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">التحديث القادم</span>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 dark:bg-amber-500/10 rounded-xl border border-slate-800 dark:border-amber-500/20 shadow-lg shadow-black/5">
            <Clock className="w-3 h-3 text-amber-500 animate-pulse" />
            <span className="text-[10px] font-black tabular-nums text-white dark:text-amber-500 tracking-widest" dir="ltr">
              {timeLeft}
            </span>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-2.5">
        {students.map((student, index) => (
          <motion.div
            key={student.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className={cn(
              "flex items-center gap-3 p-2.5 rounded-2xl transition-all relative group",
              student.rank === 1 
                ? "bg-amber-500/5 border border-amber-500/10" 
                : "hover:bg-slate-50 dark:hover:bg-slate-800/40 border border-transparent"
            )}
          >
            <div className="relative shrink-0">
              <div className={cn(
                "w-11 h-11 rounded-full overflow-hidden border-2 shadow-sm transition-transform group-hover:scale-105",
                student.rank === 1 ? "border-amber-400 ring-2 ring-amber-500/10" :
                student.rank === 2 ? "border-slate-300" :
                student.rank === 3 ? "border-orange-300" :
                "border-slate-100 dark:border-slate-800"
              )}>
                {student.avatar ? (
                  <Image src={student.avatar} alt={student.name} fill className="object-cover" />
                ) : (
                  <div className="w-full h-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 font-black text-sm">
                    {student.name[0]}
                  </div>
                )}
              </div>
              {student.rank === 1 && (
                <div className="absolute -top-1 -right-1 w-5.5 h-5.5 bg-amber-400 rounded-full flex items-center justify-center shadow-lg text-white border-2 border-white dark:border-slate-900">
                  <Crown className="w-3 h-3" />
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <p className={cn(
                "font-black text-[13px] line-clamp-1 leading-tight",
                student.rank === 1 ? "text-amber-600 dark:text-amber-400" : "text-slate-900 dark:text-white"
              )}>
                {student.name}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="flex items-center gap-0.5 px-1.5 py-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                   <Star className={cn("w-2.5 h-2.5", student.rank === 1 ? "text-amber-400 fill-amber-400" : "text-indigo-400")} />
                   <span className="text-[10px] font-black text-slate-600 dark:text-slate-400 tabular-nums">%{student.points}</span>
                </div>
              </div>
            </div>

            <div className={cn(
              "w-7 h-7 rounded-xl flex items-center justify-center text-[10px] font-black shadow-sm",
              student.rank === 1 ? "bg-amber-400 text-white" :
              student.rank === 2 ? "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400" :
              "bg-slate-100 dark:bg-slate-800/50 text-slate-400"
            )}>
              #{student.rank}
            </div>
          </motion.div>
        ))}
      </div>
      
      <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-2">
        <Sparkles className="w-3 h-3 text-amber-500/50" />
        <p className="text-[8px] font-bold text-slate-400 text-center leading-tight uppercase tracking-widest">
           تحديث يومي بناءً على نشاط آخر 7 أيام
        </p>
      </div>
    </div>
  );
}
