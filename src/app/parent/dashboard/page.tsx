"use client";

import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { ActivityHeatmap } from '@/components/parent/ActivityHeatmap';
import { ActivityTimeline } from '@/components/parent/ActivityTimeline';
import { FinancialHistory } from '@/components/parent/FinancialHistory';
import { CourseProgress } from '@/components/parent/CourseProgress';
import { Loader2, TrendingUp, Wallet, Calendar, Layout } from 'lucide-react';
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function ParentDashboardPage() {
  const { profile } = useAuth();
  const supabase = createClient();
  const studentId = profile?.id;

  // 1. Fetch Focus Sessions
  const { data: focusSessions, isLoading: focusLoading } = useQuery({
    queryKey: ['parent', studentId, 'focus_sessions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('focus_sessions')
        .select('id, started_at, duration_minutes, session_type, courses(title)')
        .eq('student_id', studentId)
        .eq('completed', true)
        .order('started_at', { ascending: false })
        .limit(100); // Limit to last 100 sessions for performance
      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });

  // 2. Fetch Lesson Progress
  const { data: lessonProgress, isLoading: lessonLoading } = useQuery({
    queryKey: ['parent', studentId, 'lesson_progress'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lesson_progress')
        .select('id, progress_percent, updated_at, lesson_id, lessons(title, courses(title))')
        .eq('student_id', studentId)
        .order('updated_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });

  // 3. Fetch Financial Data (Payments & Transactions)
  const { data: financialData, isLoading: financialLoading } = useQuery({
    queryKey: ['parent', studentId, 'finance'],
    queryFn: async () => {
      const [payments, walletTx, bookOrders] = await Promise.all([
        supabase.from('payments').select('id, amount_egp, status, created_at, metadata').eq('user_id', studentId).order('created_at', { ascending: false }).limit(20),
        supabase.from('wallet_transactions').select('id, type, amount, description, created_at').eq('user_id', studentId).order('created_at', { ascending: false }).limit(20),
        supabase.from('book_orders').select('id, book_id, quantity, total_price, status, created_at').eq('student_id', studentId).order('created_at', { ascending: false }).limit(20)
      ]);
      return { 
        payments: payments.data || [], 
        walletTx: walletTx.data || [],
        bookOrders: bookOrders.data || []
      };
    },
    enabled: !!studentId,
  });

  // 4. Fetch Course Enrollements & Progress
  const { data: enrollmentData, isLoading: enrollmentLoading } = useQuery({
    queryKey: ['parent', studentId, 'enrollments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('enrollments')
        .select(`
          course_id,
          courses (
            id, title, thumbnail_url,
            lessons (id, title)
          )
        `)
        .eq('student_id', studentId);
      
      if (error) throw error;
      return data;
    },
    enabled: !!studentId,
  });

  // Data Processing for Heatmap
  const heatmapData = useMemo(() => {
    if (!focusSessions) return [];
    const counts: Record<string, number> = {};
    focusSessions.forEach((s: any) => {
      const date = new Date(s.started_at).toISOString().split('T')[0];
      counts[date] = (counts[date] || 0) + (s.duration_minutes || 0);
    });
    return Object.entries(counts).map(([date, minutes]) => ({ date, minutes }));
  }, [focusSessions]);

  // Data Processing for Timeline
  const timelineActivities = useMemo(() => {
    if (!focusSessions && !lessonProgress) return [];
    
    const days: Record<string, any> = {};
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    });

    last7Days.forEach(date => {
      days[date] = { date, totalMinutes: 0, sessions: [], lessons: [] };
    });

    focusSessions?.forEach((s: any) => {
      const date = new Date(s.started_at).toISOString().split('T')[0];
      if (days[date]) {
        days[date].totalMinutes += s.duration_minutes || 0;
        days[date].sessions.push({
          id: s.id,
          type: s.session_type,
          duration: s.duration_minutes,
          time: new Date(s.started_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
          course: s.courses?.title || 'بدون ربط'
        });
      }
    });

    lessonProgress?.forEach((lp: any) => {
      const date = new Date(lp.updated_at).toISOString().split('T')[0];
      if (days[date]) {
        days[date].lessons.push({
          id: lp.id,
          title: lp.lessons?.title || 'درس غير معروف',
          course: lp.lessons?.courses?.title || 'كورس غير معروف',
          progress: lp.progress_percent || 0,
          date: new Date(lp.updated_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
        });
      }
    });

    return Object.values(days).sort((a, b) => b.date.localeCompare(a.date));
  }, [focusSessions, lessonProgress]);

  // Data Processing for Invoices
  const processedInvoices = useMemo(() => {
    if (!financialData) return [];
    return financialData.payments
      .filter((p: any) => p.metadata?.type === 'course_purchase' || p.metadata?.type === 'book_purchase' || !p.metadata?.type)
      .map((p: any) => ({
        id: p.id,
        courseTitle: p.metadata?.course_title || (p.metadata?.type === 'book_purchase' ? 'طلب كتب' : 'دفعة تعليمية'),
        thumbnail: '',
        amount: p.amount_egp,
        date: new Date(p.created_at).toLocaleDateString('ar-EG'),
        status: p.status === 'paid' ? 'completed' : p.status === 'pending' ? 'pending' : 'refunded'
      }));
  }, [financialData]);

  const processedTransactions = useMemo(() => {
    if (!financialData) return [];
    return [
      ...financialData.payments.map((p: any) => ({
        id: p.id,
        type: p.metadata?.type === 'wallet_topup' ? 'deposit' : 'purchase',
        amount: p.amount_egp,
        date: new Date(p.created_at).toLocaleDateString('ar-EG'),
        description: p.metadata?.type === 'wallet_topup' ? 'شحن رصيد المحفظة' : 'عملية شراء',
        status: p.status
      })),
      ...financialData.walletTx.map((t: any) => ({
        id: t.id,
        type: t.type,
        amount: t.amount,
        date: new Date(t.created_at).toLocaleDateString('ar-EG'),
        description: t.description || 'عملية في المحفظة',
        status: 'paid'
      }))
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [financialData]);

  // Data Processing for Course Cards
  const processedCourses = useMemo(() => {
    if (!enrollmentData || !lessonProgress) return [];
    return enrollmentData.map((e: any) => {
      const courseLessons = e.courses?.lessons || [];
      const completed = lessonProgress.filter((lp: any) => 
        courseLessons.some((l: any) => l.id === lp.lesson_id) && lp.progress_percent >= 90
      ).length;
      
      const lastActive = lessonProgress
        .filter((lp: any) => courseLessons.some((l: any) => l.id === lp.lesson_id))
        .sort((a: any, b: any) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0];

      return {
        id: e.courses.id,
        title: e.courses.title,
        thumbnail: e.courses.thumbnail_url,
        totalLessons: courseLessons.length,
        completedLessons: completed,
        lastActivity: lastActive ? new Date(lastActive.updated_at).toLocaleDateString('ar-EG') : 'لا يوجد نشاط',
        lastLessonTitle: lastActive?.lessons?.title || 'لا يوجد',
        lessons: courseLessons.map((l: any) => {
          const prog = lessonProgress.find((lp: any) => lp.lesson_id === l.id);
          return {
            id: l.id,
            title: l.title,
            progress: prog?.progress_percent || 0,
            isCompleted: (prog?.progress_percent || 0) >= 90,
            date: prog ? new Date(prog.updated_at).toLocaleDateString('ar-EG') : '-'
          };
        })
      };
    });
  }, [enrollmentData, lessonProgress]);

  if (focusLoading || lessonLoading || financialLoading || enrollmentLoading) {
    return (
      <div className="space-y-12 animate-pulse">
         <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-32 rounded-[2rem] bg-slate-900" />)}
         </div>
         <Skeleton className="h-64 rounded-[3rem] bg-slate-900" />
         <Skeleton className="h-96 rounded-[3rem] bg-slate-900" />
      </div>
    );
  }

  return (
    <div className="space-y-16 pb-20">
      
      {/* Stats Quick Rows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
         {[
            { label: "إجمالي أيام النشاط", value: heatmapData.length, icon: Calendar, color: "text-amber-500" },
            { label: "جلسات مكتملة", value: focusSessions?.length || 0, icon: TrendingUp, color: "text-blue-500" },
            { label: "الرصيد المتاح", value: `${profile?.wallet_balance || 0} ج.م`, icon: Wallet, color: "text-emerald-500" },
            { label: "كورسات مشتركة", value: enrollmentData?.length || 0, icon: Layout, color: "text-purple-500" }
         ].map((stat, i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 p-6 rounded-[2rem] flex items-center justify-between group hover:border-amber-500/20 transition-all">
               <div className="text-right">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">{stat.label}</p>
                  <p className="text-2xl font-black text-white">{stat.value}</p>
               </div>
               <div className={cn("w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center transition-transform group-hover:scale-110", stat.color)}>
                  <stat.icon className="w-6 h-6" />
               </div>
            </div>
         ))}
      </div>

      {/* Feature 1 — Activity History */}
      <section className="space-y-10">
         <ActivityHeatmap data={heatmapData} />
         <ActivityTimeline activities={timelineActivities} />
      </section>

      {/* Feature 2 — Financials */}
      <section>
         <FinancialHistory 
            balance={profile?.wallet_balance || 0} 
            transactions={processedTransactions as any}
            invoices={processedInvoices as any}
            bookOrders={financialData?.bookOrders.map((o: any) => ({
              id: o.id,
              itemName: o.book_id, // Simple placeholder
              quantity: o.quantity,
              price: o.total_price,
              status: o.status,
              date: new Date(o.created_at).toLocaleDateString('ar-EG')
            })) || []}
         />
      </section>

      {/* Feature 3 — Academic Progress */}
      <section>
         <CourseProgress courses={processedCourses as any} />
      </section>

    </div>
  );
}
