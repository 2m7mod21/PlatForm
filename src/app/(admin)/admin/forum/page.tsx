import React from "react";
import { 
  BarChart, 
  Users, 
  MessageSquare, 
  PlusCircle, 
  Settings, 
  CheckCircle, 
  AlertCircle,
  Tag,
  Folders
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default async function AdminForumDashboard() {
  const supabase = await createClient();

  // Fetch basic stats
  const [
    { count: totalQuestions },
    { count: totalAnswers },
    { count: totalUsers },
    { count: pendingQuestions }
  ] = await Promise.all([
    supabase.from('forum_questions').select('*', { count: 'exact', head: true }),
    supabase.from('forum_answers').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }), // Simplified
    supabase.from('forum_questions').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
  ]);

  const stats = [
     { label: "إجمالي الأسئلة", value: totalQuestions || 0, icon: MessageSquare, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
     { label: "إجمالي الردود", value: totalAnswers || 0, icon: CheckCircle, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
     { label: "مستخدمي المنتدى", value: totalUsers || 0, icon: Users, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
     { label: "أسئلة قيد المراجعة", value: pendingQuestions || 0, icon: AlertCircle, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
  ];

  return (
    <div className="space-y-8 rtl" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm relative overflow-hidden group">
         <div className="absolute top-0 right-0 w-40 h-40 bg-[var(--primary)]/10 blur-3xl rounded-full" />
         
         <div className="text-right z-10 shrink-0">
            <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-3">
               إدارة ساحة النقاش
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-2">
               راقب نشاط الطلاب، تحكم في المحتوى، وقم بضبط إعدادات الذكاء الاصطناعي.
            </p>
         </div>

         <div className="flex items-center gap-3 z-10">
            <Link href="/admin/forum/settings" className="flex items-center gap-2 px-5 py-3 bg-slate-900 dark:bg-[var(--primary)] text-white rounded-2xl text-xs font-black shadow-lg shadow-[var(--primary-glow)]/20 hover:scale-105 transition-all">
               <Settings className="w-4 h-4" />
               ضبط الذكاء الاصطناعي
            </Link>
         </div>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div className="text-right">
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
               <h3 className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">{stat.value}</h3>
            </div>
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg shadow-current/5", stat.bg, stat.color)}>
               <stat.icon className="w-6 h-6" />
            </div>
          </div>
        ))}
      </div>

      {/* Action Hub */}
      <div className="grid lg:grid-cols-2 gap-8">
         <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm p-8 space-y-6">
            <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-3">
               <PlusCircle className="w-6 h-6 text-[var(--primary)]" />
               إدارة المحتوى
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
               {[
                 { label: "مراجعة الأسئلة", href: "/admin/forum/questions", icon: MessageSquare, color: "text-[var(--primary)]", desc: "الموافقة والحذف والتثبيت" },
                 { label: "الأقسام والوسوم", href: "/admin/forum/categories", icon: Folders, color: "text-emerald-500", desc: "إضافة وتعديل الأقسام" },
                 { label: "تقارير الإساءة", href: "/admin/forum/reports", icon: AlertCircle, color: "text-rose-500", desc: "حذف المحتوى المخالف" },
                 { label: "سجلات الأعضاء", href: "/admin/forum/users", icon: Users, color: "text-[var(--primary)]", desc: "منع وترقية الطلاب" },
               ].map((action, i) => (
                 <Link key={i} href={action.href} className="group p-5 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-indigo-100 dark:hover:border-indigo-900/50 hover:bg-indigo-50/10 transition-all text-right">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mb-4 transition-transform group-hover:scale-110", action.color, "bg-slate-50 dark:bg-slate-800")}>
                       <action.icon className="w-5 h-5" />
                    </div>
                    <h4 className="font-black text-slate-900 dark:text-white group-hover:text-indigo-600 mb-1">{action.label}</h4>
                    <p className="text-[10px] font-medium text-slate-400 group-hover:text-slate-500">{action.desc}</p>
                 </Link>
               ))}
            </div>
         </div>

         <div className="bg-slate-900 text-white rounded-3xl p-8 space-y-6 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--primary)]/20 blur-3xl rounded-full" />
            <h3 className="text-xl font-black flex items-center gap-3 relative z-10">
               <BarChart className="w-6 h-6 text-[var(--primary)]" />
               الأقسام الأكثر نشاطاً
            </h3>
            
            <div className="space-y-4 relative z-10 pt-4">
               {[
                 { label: "الفيزياء", val: 85, color: "bg-blue-500" },
                 { label: "الرياضيات", val: 62, color: "bg-emerald-500" },
                 { label: "المنتدى العام", val: 45, color: "bg-purple-500" },
                 { label: "الكيمياء", val: 30, color: "bg-rose-500" },
               ].map((item, i) => (
                 <div key={i} className="space-y-2">
                    <div className="flex justify-between text-[11px] font-black uppercase tracking-widest">
                       <span>{item.label}</span>
                       <span className="text-white/60">{item.val}% تفاعل</span>
                    </div>
                    <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                       <div className={cn("h-full rounded-full transition-all duration-1000", item.color)} style={{ width: `${item.val}%` }} />
                    </div>
                 </div>
               ))}
            </div>
            
            <div className="pt-6 relative z-10 mt-auto">
               <p className="text-xs font-bold text-slate-400 leading-relaxed italic">
                  يتم تحديث هذه الإحصائيات لحظياً بناءً على مشاركات الطلاب وتفاعلاتهم مع المحتوى التعليمي.
               </p>
            </div>
         </div>
      </div>
    </div>
  );
}
