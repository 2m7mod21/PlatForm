"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import {
  Loader2,
  Trophy,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  FileText,
  ChevronLeft,
  ChevronRight,
  BarChart3,
  Calendar,
  Target
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AttemptRow {
  id: string;
  quiz_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  submitted_at: string;
  status: string;
  quizzes: {
    title_ar: string | null;
    title: string | null;
    passing_score: number | null;
  } | null;
}

export default function ExamResultsListPage() {
  const { profile } = useAuth();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "passed" | "failed">("all");
  const [page, setPage] = useState(1);

  const itemsPerPage = 6; // عرض 6 سجلات فقط لتحسين الأداء

  useEffect(() => {
    setPage(1);
  }, [search, filter]);

  useEffect(() => {
    async function fetch() {
      if (!profile) return;
      
      const cached = localStorage.getItem(`exam_results_${profile.id}`);
      if (cached) {
        setAttempts(JSON.parse(cached));
        setLoading(false);
      }

      try {
        const { data, error } = await supabase
          .from("quiz_attempts")
          .select(
            `id, quiz_id, total_score, max_score, percentage, submitted_at, status,
             quizzes ( title_ar, title, passing_score )`,
          )
          .eq("student_id", profile.id)
          .order("submitted_at", { ascending: false });

        if (!error && data) {
          setAttempts(data as any);
          localStorage.setItem(`exam_results_${profile.id}`, JSON.stringify(data));
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, [profile]);

  const filtered = attempts.filter((a) => {
    const title = (a.quizzes?.title_ar || a.quizzes?.title || "").toLowerCase();
    const matchesSearch = title.includes(search.toLowerCase());
    const passingScore = a.quizzes?.passing_score ?? 50;
    const isPassing = (a.percentage || 0) >= passingScore;
    const matchesFilter = filter === "all" || (filter === "passed" && isPassing) || (filter === "failed" && !isPassing);
    return matchesSearch && matchesFilter;
  });

  const passCount = attempts.filter((a) => {
    const ps = a.quizzes?.passing_score ?? 50;
    return (a.percentage || 0) >= ps;
  }).length;

  const avgPct = attempts.length > 0
      ? Math.round(attempts.reduce((s, a) => s + (a.percentage || 0), 0) / attempts.length)
      : 0;

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const currentItems = filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 py-6 md:py-10 rtl" dir="rtl">
      
      {/* --- Header --- */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-4 justify-center lg:justify-start">
          <div className="w-14 h-14 bg-[var(--primary)] text-white rounded-2xl flex items-center justify-center shadow-lg shadow-[var(--primary)]/20">
            <Trophy className="w-8 h-8" />
          </div>
          <div className="text-right">
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">سجل الاختبارات</h1>
            <p className="text-slate-500 font-bold text-sm">متابعة مستواك الأكاديمي ونتائجك</p>
          </div>
        </div>

        {!loading && (
          <div className="flex items-center justify-center gap-3">
            {[
              { label: "إجمالي", val: attempts.length, color: "text-slate-900" },
              { label: "ناجح", val: passCount, color: "text-emerald-600" },
              { label: "متوسط", val: `${avgPct}%`, color: "text-[var(--primary)]" }
            ].map((s, i) => (
              <div key={i} className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl px-5 py-3 text-center min-w-[80px] shadow-sm">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                <p className={cn("text-xl font-black", s.color)}>{s.val}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- Search & Filter --- */}
      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative w-full group">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors" />
          <input
            type="text"
            placeholder="ابحث عن اسم الاختبار..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-14 pr-12 pl-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 focus:border-[var(--primary)] outline-none font-bold text-sm transition-all shadow-sm"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0 no-scrollbar">
          {(["all", "passed", "failed"] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "h-14 px-6 rounded-2xl font-black text-xs whitespace-nowrap transition-all border-2",
                filter === f
                  ? "bg-[var(--primary)] border-[var(--primary)] text-white shadow-lg shadow-[var(--primary)]/20"
                  : "bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-500 hover:border-slate-200"
              )}
            >
              {f === "all" ? "الكل" : f === "passed" ? "ناجح ✅" : "لم يوفق ❌"}
            </button>
          ))}
        </div>
      </div>

      {/* --- Main Content --- */}
      <div className="space-y-4">
        {loading ? (
          <div className="py-20 text-center flex flex-col items-center gap-4">
            <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
            <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">جاري جلب النتائج...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-20 bg-slate-50 dark:bg-slate-900/50 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800 text-center flex flex-col items-center gap-4">
            <FileText className="w-16 h-16 text-slate-200" />
            <p className="text-slate-500 font-black">لا توجد نتائج مطابقة لبحثك</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {currentItems.map((attempt) => {
              const quiz = attempt.quizzes;
              const title = quiz?.title_ar || quiz?.title || "اختبار محذوف";
              const ps = quiz?.passing_score ?? 50;
              const pct = attempt.percentage || 0;
              const isPassing = pct >= ps;

              return (
                <motion.div
                  key={attempt.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white dark:bg-slate-900 rounded-[1.8rem] p-4 md:p-6 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row items-center gap-6"
                >
                  {/* Status Indicator */}
                  <div className={cn(
                    "w-16 h-16 rounded-2xl flex items-center justify-center shrink-0",
                    isPassing ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                  )}>
                    {isPassing ? <CheckCircle2 className="w-8 h-8" /> : <XCircle className="w-8 h-8" />}
                  </div>

                  {/* Title & Date */}
                  <div className="flex-1 text-center md:text-right space-y-1">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white line-clamp-1">{title}</h3>
                    <div className="flex items-center justify-center md:justify-start gap-3 text-slate-400 font-bold text-xs">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(attempt.submitted_at).toLocaleDateString("ar-EG")}</span>
                      <span className="flex items-center gap-1"><Target className="w-3 h-3" /> درجة النجاح: {ps}%</span>
                    </div>
                  </div>

                  {/* Score Info */}
                  <div className="flex items-center gap-8 px-8 py-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">الدرجة</p>
                      <p className="text-lg font-black text-slate-900 dark:text-white tabular-nums">{attempt.total_score} <span className="text-xs text-slate-300">/ {attempt.max_score}</span></p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-black text-slate-400 uppercase mb-1">النسبة</p>
                      <p className={cn("text-lg font-black tabular-nums", isPassing ? "text-emerald-500" : "text-rose-500")}>{pct}%</p>
                    </div>
                  </div>

                  {/* Action */}
                  <Button asChild className="w-full md:w-auto h-12 px-8 rounded-xl bg-slate-900 dark:bg-white dark:text-slate-900 hover:opacity-90 font-black gap-2 transition-all">
                    <Link href={`/quizzes/${attempt.quiz_id}/results?attemptId=${attempt.id}`}>
                      التفاصيل
                      <ChevronLeft className="w-4 h-4" />
                    </Link>
                  </Button>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* --- Pagination Controls < 1 من 3 > --- */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-6">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="w-12 h-12 p-0 rounded-xl border-slate-200 dark:border-slate-800"
          >
            <ChevronRight className="w-5 h-5" />
          </Button>

          <div className="flex items-center gap-2 font-black text-sm">
            <span className="w-8 h-8 flex items-center justify-center bg-[var(--primary)] text-white rounded-lg shadow-md shadow-[var(--primary)]/20">{page}</span>
            <span className="text-slate-400">من</span>
            <span className="text-slate-600 dark:text-slate-300">{totalPages}</span>
          </div>

          <Button
            variant="outline"
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
            className="w-12 h-12 p-0 rounded-xl border-slate-200 dark:border-slate-800"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>
        </div>
      )}
    </div>
  );
}
