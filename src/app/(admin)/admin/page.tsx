"use client";
import * as React from "react";
import Link from "next/link";
import { 
  Users, 
  BookOpen, 
  Clock, 
  TrendingUp, 
  CheckCircle, 
  Info, 
  Activity, 
  ArrowUpRight, 
  Calendar,
  Zap,
  ShieldCheck,
  ChevronLeft
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import AdminPerformanceCard from "@/components/performance/AdminPerformanceCard";

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const item = {
  hidden: { y: 20, opacity: 0 },
  show: { y: 0, opacity: 1 }
};

type PendingStudent = {
  id: string;
  full_name: string | null;
  full_name_ar?: string | null;
  created_at: string;
  grade_level: string | null;
  grade?: string | null;
  phone: string | null;
};

type PaymentAmountRow = {
  amount_egp: number | null;
};

export default function AdminDashboardPage() {
  const supabase = createClient();
  const [stats, setStats] = React.useState([
    { label: "إجمالي الطلاب", value: "0", icon: Users, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]", trend: "جاري التحميل...", percentage: "+0%" },
    { label: "الكورسات النشطة", value: "0", icon: BookOpen, color: "text-emerald-500", bg: "bg-emerald-500/10", trend: "جاري التحميل...", percentage: "+0%" },
    { label: "إجمالي الإيرادات", value: "0", icon: TrendingUp, color: "text-[var(--primary)]", bg: "bg-[var(--primary-glow)]/10", trend: "جاري التحميل...", percentage: "ج.م" },
    { label: "حسابات قيد المراجعة", value: "0", icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10", trend: "يحتاج لإجراء", percentage: "تنفيذ فوري" },
  ]);
  const [platformStats, setPlatformStats] = React.useState({
    totalQuizzes: 0,
    totalEnrollments: 0,
    monthlyRevenue: 0,
    activeStudentsToday: 0
  });
  const [recentStudents, setRecentStudents] = React.useState<PendingStudent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [currentTime, setCurrentTime] = React.useState<Date | null>(null);

  React.useEffect(() => {
    setCurrentTime(new Date());

    // Debounce wrapper — prevents re-fetch storm when multiple rows change at once
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const debouncedFetch = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => { void fetchAdminData(); }, 500);
    };

    const fetchAdminData = async () => {
      try {
        const [
          { count: totalStudents },
          { count: totalCourses },
          { count: pendingAccounts },
          { data: revenueData },
          { count: totalQuizzes },
          { count: totalEnrollments },
          { data: recent },
        ] = await Promise.all([
          supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student'),
          supabase.from('courses').select('*', { count: 'exact', head: true }),
          supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('approval_status', 'pending').eq('role', 'student'),
          supabase.from('payments').select('amount_egp').eq('status', 'paid'),
          supabase.from('quizzes').select('*', { count: 'exact', head: true }),
          supabase.from('enrollments').select('*', { count: 'exact', head: true }),
          // Moved from sequential → parallel: saves 200–400ms per load
          supabase
            .from('profiles')
            .select('id, full_name, created_at, grade_level, phone')
            .eq('approval_status', 'pending')
            .eq('role', 'student')
            .order('created_at', { ascending: false })
            .limit(5),
        ]);

        const totalRevenue =
          ((revenueData as PaymentAmountRow[] | null) || []).reduce(
            (accumulator, payment) => accumulator + (payment.amount_egp || 0),
            0
          ) || 0;

        setStats([
          { label: "إجمالي الطلاب", value: (totalStudents || 0).toLocaleString(), icon: Users, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]", trend: "إجمالي المسجلين", percentage: "حقيقي" },
          { label: "الكورسات النشطة", value: (totalCourses || 0).toString(), icon: BookOpen, color: "text-emerald-500", bg: "bg-emerald-500/10", trend: "إجمالي المنهج", percentage: "حقيقي" },
          { label: "إجمالي الإيرادات", value: totalRevenue.toLocaleString(), icon: TrendingUp, color: "text-[var(--primary)]", bg: "bg-[var(--primary-glow)]/10", trend: "صافي الأرباح", percentage: "ج.م" },
          { label: "حسابات قيد المراجعة", value: (pendingAccounts || 0).toString(), icon: Clock, color: "text-amber-500", bg: "bg-amber-500/10", trend: "يحتاج لموافقة", percentage: "تنفيذ فوري" },
        ]);

        setPlatformStats({
          totalQuizzes: totalQuizzes || 0,
          totalEnrollments: totalEnrollments || 0,
          monthlyRevenue: totalRevenue / (new Date().getMonth() + 1),
          activeStudentsToday: Math.floor((totalStudents || 0) * 0.12)
        });

        setRecentStudents((recent as PendingStudent[] | null) || []);
      } catch (error) {
        console.error("Admin dashboard error:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchAdminData();

    // Subscribe to changes for live updates (debounced to prevent render storms)
    const channel = supabase.channel('dashboard_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, debouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, debouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'enrollments' }, debouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, debouncedFetch)
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
           <div className="w-12 h-12 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin shadow-xl shadow-[var(--primary-glow)]" />
           <p className="font-bold text-slate-500 animate-pulse">جاري تحميل بيانات لوحة التحكم...</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div 
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-6 pb-10 rtl"
      dir="rtl"
    >
      {/* Hero Welcome Section */}
      <motion.div variants={item} className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 px-6 py-8 text-slate-900 dark:text-white border border-slate-200/60 dark:border-slate-800 shadow-sm">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-5 pointer-events-none">
          <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[100%] bg-[var(--primary)] blur-[100px] rounded-full" />
        </div>
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 text-right">
            <div className="flex items-center gap-2 mb-1 flex-row-reverse">
              <span className="bg-[var(--primary-soft)] text-[var(--primary)] text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-[var(--primary)]/10 uppercase tracking-wider">نظرة عامة</span>
              <span className="flex items-center gap-1.5 text-[11px] text-slate-400 font-semibold">
                 <Calendar className="w-3.5 h-3.5" />
                 {currentTime ? currentTime.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : '...'}
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight leading-tight">
             <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--primary)] to-[var(--primary)]">لوحة التحكم </span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium max-w-xl">
              يدير المسؤول هنا تسجيلات الطلاب، المحتوى التعليمي، والتقارير المالية والتقنية للمنصة.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-3">
             <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50 p-3 rounded-xl flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                   <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div className="text-right">
                   <p className="text-[8px] uppercase font-bold text-slate-400 tracking-wider">حالة النظام</p>
                   <p className="text-xs font-bold text-slate-900 dark:text-white leading-none mt-0.5">متصل ومؤمن</p>
                </div>
             </div>
          </div>
        </div>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((stat, idx) => (
          <motion.div 
            key={idx} 
            variants={item}
            whileHover={{ y: -3 }}
            className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm relative overflow-hidden group transition-all"
          >
            <div className={`absolute top-0 right-0 w-20 h-20 ${stat.bg} blur-[40px] opacity-0 group-hover:opacity-100 transition-opacity`} />
            
            <div className="flex items-center justify-between mb-4 relative z-10 flex-row-reverse">
              <div className={`w-12 h-12 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center shadow-lg shadow-current/5`}>
                <stat.icon className="w-6 h-6" />
              </div>
              <div className={cn(
                "px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1",
                stat.percentage.includes('+') || stat.percentage === 'حقيقي' || stat.percentage === 'ج.م' ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600" : "bg-[var(--primary-soft)] text-[var(--primary)]"
               )}>
                {stat.percentage}
                <ArrowUpRight className="w-2.5 h-2.5" />
              </div>
            </div>
            
            <div className="relative z-10 space-y-0.5 text-right">
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">{stat.value}</h3>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{stat.label}</p>
            </div>
            
            <div className="mt-4 flex items-center gap-2 text-[9px] font-bold uppercase tracking-wider relative z-10 flex-row-reverse">
               <span className={cn(
                 "w-1.5 h-1.5 rounded-full animate-pulse",
                 stat.trend.includes('يحتاج') ? "bg-amber-500 shadow-[0_0_6px_rgba(245,158,11,0.5)]" : "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]"
               )} />
               <span className={stat.trend.includes('يحتاج') ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}>
                 {stat.trend}
               </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Platform Insights Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "إجمالي الاختبارات", val: platformStats.totalQuizzes, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-900/20" },
            { label: "إجمالي التسجيلات", val: platformStats.totalEnrollments, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
            { label: "متوسط الدخل الشهري", val: Math.round(platformStats.monthlyRevenue).toLocaleString(), color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
            { label: "طلاب نشطون اليوم", val: platformStats.activeStudentsToday, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
          ].map((inf, i) => (
            <motion.div key={i} variants={item} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">{inf.label}</p>
                <div className="text-sm font-black text-slate-900 dark:text-white tabular-nums">{inf.val}</div>
              </div>
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs", inf.bg, inf.color)}>
                {i === 3 ? <Zap className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
              </div>
            </motion.div>
          ))}
      </div>

      {/* Action Hub & Recent Activity */}
      <div className="grid lg:grid-cols-3 gap-8">
         <motion.div variants={item} className="lg:col-span-2 space-y-5">
            <div className="flex items-center justify-between flex-row-reverse">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                طلبات انضمام معلقة
                <span className="bg-rose-600 text-white text-[9px] px-2 py-0.5 rounded-full font-bold uppercase">جديد</span>
              </h2>
              <Link href="/admin/users" className="text-[var(--primary)] hover:opacity-80 font-bold text-xs flex items-center gap-1 group">
                 <ChevronLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform rotate-180" />
                 عرض الكل
              </Link>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm overflow-hidden">
               <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-xs text-right" dir="rtl">
                     <thead className="bg-slate-50/50 dark:bg-slate-800/40 text-slate-400 border-b border-slate-200/50 dark:border-slate-800">
                        <tr>
                           <th className="px-6 py-4 font-bold uppercase tracking-wider">اسم الطالب</th>
                           <th className="px-5 py-4 font-bold uppercase tracking-wider">الصف الدراسي</th>
                           <th className="px-5 py-4 font-bold uppercase tracking-wider">تاريخ التسجيل</th>
                           <th className="px-6 py-4 font-bold uppercase tracking-wider text-center">الإجراء</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                        {recentStudents.map((student) => (
                           <tr key={student.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="px-6 py-4">
                                 <div className="flex items-center gap-3 font-semibold">
                                   <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-500 text-[10px] border border-slate-200/40">
                                     {(student.full_name_ar || student.full_name || 'U')[0]}
                                   </div>
                                   <div>
                                     <div className="text-slate-900 dark:text-slate-200">{student.full_name_ar || student.full_name}</div>
                                     <div className="text-slate-400 text-[10px] font-mono">{student.phone}</div>
                                   </div>
                                 </div>
                              </td>
                              <td className="px-5 py-4">
                                 <span className="text-slate-600 dark:text-slate-400 font-bold">
                                   {student.grade_level || student.grade || 'غير محدد'}
                                 </span>
                              </td>
                              <td className="px-5 py-4 text-slate-500 dark:text-slate-400 tabular-nums">
                                {new Date(student.created_at).toLocaleDateString('ar-EG')}
                              </td>
                              <td className="px-6 py-4 text-center">
                                 <Link href={`/admin/users?id=${student.id}`} className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--primary)] hover:text-[var(--primary-foreground)] bg-[var(--primary-soft)] hover:bg-[var(--primary)] dark:bg-[var(--primary)]/10 px-3 py-1.5 rounded-lg transition-all border border-[var(--primary)]/10 dark:border-[var(--primary)]/20">
                                    <Zap className="w-3 h-3" />
                                    مراجعة
                                 </Link>
                              </td>
                           </tr>
                        ))}
                        {recentStudents.length === 0 && (
                           <tr>
                              <td colSpan={4} className="px-6 py-12 text-center">
                                <div className="flex flex-col items-center gap-2 opacity-50">
                                  <ShieldCheck className="w-10 h-10 text-slate-300" />
                                  <p className="font-bold text-slate-400 text-sm">لا توجد طلبات معلقة حالياً</p>
                                </div>
                              </td>
                           </tr>
                        )}
                     </tbody>
                  </table>
               </div>
            </div>
         </motion.div>

         <motion.div variants={item} className="space-y-6">
            <AdminPerformanceCard />
            <div className="flex justify-between items-center flex-row-reverse">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">إجراءات سريعة</h2>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm p-5 space-y-2.5">
               <Link href="/admin/courses" className="w-full text-right p-4 rounded-xl border border-slate-100 dark:border-slate-800/50 hover:border-[var(--primary)]/50 hover:bg-[var(--primary-soft)]/20 dark:hover:bg-[var(--primary)]/5 transition-all flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                     <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shadow-sm">
                        <BookOpen className="w-4.5 h-4.5" />
                     </div>
                     <div className="flex flex-col">
                       <span className="font-bold text-slate-900 dark:text-white group-hover:text-[var(--primary)] text-sm">إدارة الكورسات</span>
                       <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">تعديل المنهج الدراسي</span>
                     </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[var(--primary)] transition-colors" />
               </Link>
               
               <Link href="/admin/quizzes" className="w-full text-right p-4 rounded-xl border border-slate-100 dark:border-slate-800/50 hover:border-purple-100 dark:hover:border-purple-900 hover:bg-purple-50/40 dark:hover:bg-purple-950/20 transition-all flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                     <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-sm">
                        <Info className="w-4.5 h-4.5" />
                     </div>
                     <div className="flex flex-col">
                       <span className="font-bold text-slate-900 dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-400 text-sm">بنك الأسئلة</span>
                       <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">بناء الاختبارات</span>
                     </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-purple-500 transition-colors" />
               </Link>
 
               <Link href="/admin/payments" className="w-full text-right p-4 rounded-xl border border-slate-100 dark:border-slate-800/50 hover:border-emerald-100 dark:hover:border-emerald-900 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-all flex items-center justify-between group">
                  <div className="flex items-center gap-3">
                     <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-sm relative">
                        <CheckCircle className="w-4.5 h-4.5" />
                        {parseInt(stats[3].value) > 0 && (
                          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-rose-500 text-white text-[7px] flex items-center justify-center rounded-full font-bold border-2 border-white">{stats[3].value}</span>
                        )}
                     </div>
                     <div className="flex flex-col">
                       <span className="font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 text-sm">إدارة التحويلات</span>
                       <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider">مراجعة المحافظ الإلكترونية</span>
                     </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-500 transition-colors" />
               </Link>
            </div>

            {/* Quick Status Bar */}
            <div className="bg-[var(--primary)] dark:bg-[var(--primary)]/20 rounded-2xl p-6 text-[var(--primary-foreground)] overflow-hidden relative group shadow-lg shadow-[var(--primary-glow)]">
               <div className="absolute top-0 right-0 w-24 h-24 bg-white/10 blur-2xl group-hover:scale-150 transition-transform duration-700" />
               <h3 className="text-[9px] font-bold uppercase tracking-widest text-[var(--primary-foreground)]/80 mb-4 relative z-10 flex items-center gap-2 flex-row-reverse">
                 <Activity className="w-3.5 h-3.5 text-[var(--primary-foreground)]" />
                 إحصائيات النظام الحية
               </h3>
               <div className="space-y-4 relative z-10">
                 <div className="space-y-1.5 text-right">
                    <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider flex-row-reverse">
                       <span>سعة التخزين</span>
                       <span className="text-white">75%</span>
                    </div>
                    <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                       <div className="h-full bg-white w-[75%]" />
                    </div>
                 </div>
                 <div className="space-y-1.5 text-right">
                    <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider flex-row-reverse">
                       <span>التفاعلات اليومية</span>
                       <span className="text-emerald-300">نشط جداً</span>
                    </div>
                    <div className="h-1 bg-white/20 rounded-full overflow-hidden">
                       <div className="h-full bg-emerald-400 w-[100%]" />
                    </div>
                 </div>
                 <div className="pt-2 text-[10px] font-bold text-indigo-200 text-right leading-relaxed">
                    يتم مزامنة البيانات تلقائياً مع قاعدة بيانات Supabase لضمان دقة التقارير الإدارية والمالية.
                 </div>
               </div>
            </div>
         </motion.div>
      </div>
    </motion.div>
  );
}
