"use client";

import React from 'react';
import { motion } from 'framer-motion';

interface ActivityHeatmapProps {
  data: { date: string; minutes: number }[];
}

export function ActivityHeatmap({ data }: ActivityHeatmapProps) {
  // Generate last 12 weeks (84 days)
  const today = new Date();
  const days = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (83 - i));
    return d.toISOString().split('T')[0];
  });

  const getColor = (minutes: number) => {
    if (minutes === 0) return 'bg-zinc-800';
    if (minutes <= 30) return 'bg-amber-900';
    if (minutes <= 60) return 'bg-amber-700';
    return 'bg-amber-400';
  };

  const getMinutesForDate = (date: string) => {
    return data.find(d => d.date === date)?.minutes || 0;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 lg:p-8 space-y-6">
      <div className="flex items-center justify-between flex-row-reverse">
        <h3 className="text-xl font-black text-white tracking-tight">خريطة النشاط والتركيز</h3>
        <div className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest">
          <span>أكثر</span>
          <div className="w-3 h-3 rounded-sm bg-amber-400" />
          <div className="w-3 h-3 rounded-sm bg-amber-700" />
          <div className="w-3 h-3 rounded-sm bg-amber-900" />
          <div className="w-3 h-3 rounded-sm bg-zinc-800" />
          <span>أقل</span>
        </div>
      </div>

      <div className="overflow-x-auto no-scrollbar pb-4" dir="rtl">
        <div className="grid grid-flow-col grid-rows-7 gap-1.5 min-w-max">
          {days.map((day, idx) => {
            const minutes = getMinutesForDate(day);
            return (
              <motion.div
                key={day}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: idx * 0.005 }}
                title={`${formatDate(day)} — ${minutes} دقيقة تركيز`}
                className={`w-3.5 h-3.5 rounded-sm ${getColor(minutes)} cursor-pointer transition-colors hover:ring-2 hover:ring-white/20`}
              />
            );
          })}
        </div>
      </div>
      
      <p className="text-[10px] font-bold text-slate-500 text-right">موضحاً نشاط آخر ١٢ أسبوعاً من جلسات التركيز المكتملة.</p>
    </div>
  );
}
