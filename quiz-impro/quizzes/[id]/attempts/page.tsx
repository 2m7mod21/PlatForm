"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { getQuizAttemptsAdmin } from "@/app/actions/admin";
import {
  Loader2,
  Users,
  Search,
  ArrowRight,
  Trophy,
  Clock,
  CheckCircle2,
  XCircle,
  Filter,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface Attempt {
  id: string;
  student_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  submitted_at: string;
  total_time_seconds: number;
  status: string;
  profiles: {
    full_name: string;
    email: string;
    phone: string;
  } | null;
}

export default function QuizAttemptsPage() {
  const params = useParams();
  const quizId = params.id as string;

  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [quizInfo, setQuizInfo] = useState<{ title: string; max_score: number; passing_score: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"rank" | "latest" | "fastest">("rank");

  useEffect(() => {
    async function loadData() {
      if (!quizId) return;
      try {
        setLoading(true);
        const result = await getQuizAttemptsAdmin(quizId);
        
        if (!result.success) {
          throw new Error(result.error);
        }

        if (result.quizInfo) {
          setQuizInfo({
            title: result.quizInfo.title_ar || result.quizInfo.title || "الاختبار",
            max_score: result.quizInfo.max_score || 0,
            passing_score: result.quizInfo.passing_score || 50,
          });
        }
        
        // Ensure profiles is treated as a single object, not array
        const formatted = (result.attempts || []).map((a: any) => ({
          ...a,
          profiles: Array.isArray(a.profiles) ? a.profiles[0] : a.profiles
        }));

        // Sort and Rank: Highest score first, then shortest time
        const ranked = [...formatted]
          .sort((a, b) => {
            if (b.total_score !== a.total_score) {
              return b.total_score - a.total_score;
            }
            return (a.total_time_seconds || 0) - (b.total_time_seconds || 0);
          })
          .map((attempt, index, array) => {
            // Logic for identical ranks if score and time match
            let rank = index + 1;
            if (index > 0) {
              const prev = array[index - 1];
              if (prev.total_score === attempt.total_score && prev.total_time_seconds === attempt.total_time_seconds) {
                // Find the first occurrence of this rank
                let firstIndex = index - 1;
                while (firstIndex >= 0 && array[firstIndex].total_score === attempt.total_score && array[firstIndex].total_time_seconds === attempt.total_time_seconds) {
                  firstIndex--;
                }
                rank = firstIndex + 2;
              }
            }
            return { ...attempt, rank };
          });
        
        setAttempts(ranked);
      } catch (err) {
        console.error(err);
        toast.error("فشل في تحميل النتائج");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [quizId]);

  const sortedAndFiltered = attempts
    .filter((a) =>
      (a.profiles?.full_name || "").toLowerCase().includes(search.toLowerCase()) ||
      (a.profiles?.phone || "").includes(search)
    )
    .sort((a, b) => {
      if (sortBy === "latest") {
        return new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime();
      }
      if (sortBy === "fastest") {
        return (a.total_time_seconds || 0) - (b.total_time_seconds || 0);
      }
      return (a as any).rank - (b as any).rank;
    });

  return (
    <div className="space-y-6 pb-20 rtl" dir="rtl">
      {/* ── Header ── */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/quizzes"
          className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-[var(--primary)] transition-colors"
        >
          <ArrowRight className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-3">
            نتائج الطلاب
          </h1>
          <p className="text-sm font-bold text-slate-500 mt-1">
            {quizInfo?.title}
          </p>
        </div>
        
        {/* Sort Dropdown */}
        <div className="mr-auto">
          <div className="relative group">
            <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-slate-400 group-hover:text-[var(--primary)] transition-colors">
              <Filter className="w-4 h-4" />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="appearance-none h-12 pr-11 pl-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-xs font-black text-slate-700 dark:text-slate-200 outline-none focus:border-[var(--primary)] shadow-sm cursor-pointer transition-all min-w-[160px]"
            >
              <option value="rank">الترتيب (الدرجة والوقت)</option>
              <option value="latest">الأحدث أولاً</option>
              <option value="fastest">الأسرع حلاً</option>
            </select>
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-400">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* ── Stats & Search ── */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 shadow-sm md:col-span-1 flex flex-col justify-center items-center text-center">
          <div className="w-12 h-12 bg-blue-50 dark:bg-blue-500/10 rounded-2xl flex items-center justify-center mb-3">
            <Users className="w-6 h-6 text-blue-500" />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي الممتحنين</p>
          <p className="text-3xl font-black text-slate-900 dark:text-white">{attempts.length}</p>
        </div>

        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl p-4 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm md:col-span-3 flex items-center">
          <div className="relative flex-1 group">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors" />
            <input
              type="text"
              placeholder="ابحث باسم الطالب أو رقم الهاتف..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-14 pr-12 pl-4 rounded-2xl bg-white dark:bg-black font-black text-sm text-slate-900 dark:text-white border border-slate-100 dark:border-slate-800 outline-none focus:border-[var(--primary)] shadow-inner"
            />
          </div>
        </div>
      </div>

      {/* ── Table ── */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-16 flex flex-col items-center gap-4 border border-slate-100 dark:border-slate-800">
          <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">جاري التحميل...</p>
        </div>
       ) : sortedAndFiltered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-24 text-center border-4 border-dashed border-slate-100 dark:border-slate-800">
          <Users className="w-14 h-14 text-slate-200 mx-auto mb-4" />
          <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">
            {attempts.length === 0 ? "لم يقم أي طالب بأداء هذا الاختبار بعد" : "لا توجد نتائج مطابقة"}
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-black text-[10px] uppercase tracking-widest">
                <tr>
                  <th className="px-6 py-4 rounded-tr-[2rem]">الترتيب</th>
                  <th className="px-6 py-4">الطالب</th>
                  <th className="px-6 py-4">رقم الهاتف</th>
                  <th className="px-6 py-4">الدرجة</th>
                  <th className="px-6 py-4">النسبة</th>
                  <th className="px-6 py-4">الحالة</th>
                  <th className="px-6 py-4">مدة الحل</th>
                  <th className="px-6 py-4">وقت التسليم</th>
                  <th className="px-6 py-4 rounded-tl-[2rem]">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-bold">
                <AnimatePresence mode="popLayout">
                  {sortedAndFiltered.map((attempt) => {
                    const isPassing = attempt.percentage >= (quizInfo?.passing_score || 50);
                    
                    return (
                      <motion.tr
                        key={attempt.id}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shadow-sm",
                            (attempt as any).rank === 1 ? "bg-amber-100 text-amber-600 border border-amber-200" :
                            (attempt as any).rank === 2 ? "bg-slate-100 text-slate-500 border border-slate-200" :
                            (attempt as any).rank === 3 ? "bg-orange-50 text-orange-600 border border-orange-100" :
                            "bg-slate-50 text-slate-400 border border-slate-100"
                          )}>
                            {(attempt as any).rank}
                            {(attempt as any).rank === 1 && <Trophy className="w-3 h-3 absolute -top-1 -right-1 text-amber-500 fill-amber-500" />}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-slate-900 dark:text-white">
                          <div className="flex flex-col">
                            <span>{attempt.profiles?.full_name || "مستخدم غير معروف"}</span>
                            {(attempt as any).rank <= 3 && (
                              <span className="text-[9px] text-amber-600 font-black uppercase tracking-tighter">من الأوائل</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-slate-500 font-mono">
                          {attempt.profiles?.phone || "—"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={cn(
                            "px-2.5 py-1 rounded-lg text-xs",
                            isPassing ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" : "bg-rose-50 text-rose-600 dark:bg-rose-500/10"
                          )}>
                            {attempt.total_score} / {attempt.max_score}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={cn("h-full rounded-full", isPassing ? "bg-emerald-500" : "bg-rose-500")}
                                style={{ width: `${attempt.percentage}%` }}
                              />
                            </div>
                            <span className="text-[10px]">{attempt.percentage}%</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {isPassing ? (
                            <span className="flex items-center gap-1.5 text-emerald-600 text-xs">
                              <CheckCircle2 className="w-4 h-4" /> ناجح
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 text-rose-600 text-xs">
                              <XCircle className="w-4 h-4" /> راسب
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                             <Clock className="w-3.5 h-3.5" />
                             {Math.floor((attempt.total_time_seconds || 0) / 60)}د : {(attempt.total_time_seconds || 0) % 60}ث
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-slate-400 text-xs">
                          {new Date(attempt.submitted_at).toLocaleString("ar-EG", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                           <Link
                             href={`/admin/quizzes/${quizId}/attempts/${attempt.id}`}
                             className="inline-flex items-center gap-1.5 px-4 py-2 bg-[var(--primary)] text-white rounded-xl text-xs font-black shadow-sm shadow-[var(--primary)]/20 hover:opacity-90 transition-all"
                           >
                             <Search className="w-3.5 h-3.5" /> التفاصيل
                           </Link>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
