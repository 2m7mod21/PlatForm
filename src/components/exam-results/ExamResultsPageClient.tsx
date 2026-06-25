"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  Loader2, Trophy, Clock, CheckCircle2, XCircle, Search, FileText,
  ChevronLeft, ChevronRight, BarChart3
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { readClientCache, writeClientCache, buildScopedCacheKey } from "@/lib/client-cache";
import { getExamResultsAction, ExamResultsPayload, ExamResultRow, invalidateExamResultsCache } from "@/app/actions/exam-results";
import { RefreshCw } from "lucide-react";

const RESULTS_SWR_TTL_MS = 60 * 1000; // 60s polling

export function ExamResultsPageClient({ initialData }: { initialData: ExamResultsPayload | null }) {
  const { profile } = useAuth();

  const [loading, setLoading] = useState(!initialData);
  const [attempts, setAttempts] = useState<ExamResultRow[]>(initialData?.results || []);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "passed" | "failed">("all");
  const [page, setPage] = useState(1);

  const cacheKey = profile?.id ? buildScopedCacheKey("exam-results-swr", profile.id) : "";

  useEffect(() => {
    setPage(1);
  }, [search, filter]);

  const fetchResults = useCallback(async (isSilent: boolean) => {
    if (!profile) return;
    if (!isSilent) setLoading(true);

    try {
      const data = await getExamResultsAction();
      if (data) {
        setAttempts(data.results);
        writeClientCache(cacheKey, data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [profile, cacheKey]);

  useEffect(() => {
    if (!profile) return;

    if (initialData) {
      setAttempts(initialData.results);
      writeClientCache(cacheKey, initialData);
      setLoading(false);

      const ageMs = Date.now() - (initialData.fetchedAt || 0);
      if (ageMs > RESULTS_SWR_TTL_MS) {
        void fetchResults(true);
      }
    } else {
      const cached = readClientCache<ExamResultsPayload>(cacheKey, Infinity);
      if (cached.data) {
        setAttempts(cached.data.results);
      }
      void fetchResults(!cached.data);
    }

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchResults(true);
      }
    }, RESULTS_SWR_TTL_MS);

    return () => clearInterval(intervalId);
  }, [profile, initialData, fetchResults, cacheKey]);

  const filtered = attempts.filter((a) => {
    const title = (a.quizzes?.title_ar || a.quizzes?.title || "").toLowerCase();
    const matchesSearch = title.includes(search.toLowerCase());

    const passingScore = a.quizzes?.passing_score ?? 50;
    const isPassing = (a.percentage || 0) >= passingScore;

    const matchesFilter =
      filter === "all" ||
      (filter === "passed" && isPassing) ||
      (filter === "failed" && !isPassing);

    return matchesSearch && matchesFilter;
  });

  // ── Aggregate stats ────────────────────────────────────────────────────
  const passCount = attempts.filter((a) => {
    const ps = a.quizzes?.passing_score ?? 50;
    return (a.percentage || 0) >= ps;
  }).length;

  const avgPct =
    attempts.length > 0
      ? Math.round(attempts.reduce((s, a) => s + (a.percentage || 0), 0) / attempts.length)
      : 0;

  // ── Pagination ──
  const itemsPerPage = 8;
  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const currentItems = filtered.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  return (
    <div className="space-y-8 pb-20 rtl" dir="rtl">
      {/* ── Header ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[var(--border)]"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center border border-primary/20">
            <Trophy className="w-7 h-7 text-primary" />
          </div>
          <div>
            <div className="flex items-center justify-between gap-4">
              <h1 className="text-3xl font-black text-foreground tracking-tight">
                سجل الاختبارات
              </h1>
              <Button 
                 variant="outline" 
                 size="sm" 
                 onClick={async () => {
                    if (profile?.id) {
                       setLoading(true);
                       await invalidateExamResultsCache(profile.id);
                       await fetchResults(false);
                    }
                 }}
                 className="h-8 rounded-lg px-3 text-[10px] font-black gap-2 border-slate-200 dark:border-slate-800 hover:bg-primary hover:text-white transition-all shadow-sm"
              >
                 <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                 تحديث البيانات
              </Button>
            </div>
            <p className="text-muted-foreground font-bold mt-1">
              سجل جميع اختباراتك ودرجاتك
            </p>
          </div>
        </div>

        {/* Stats pills */}
        {!loading && attempts.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="bg-card border border-[var(--border)] rounded-2xl px-4 py-3 text-center shadow-[var(--card-shadow)]">
              <p className="text-[9px] font-black text-[var(--muted-foreground)] uppercase tracking-widest">إجمالي</p>
              <p className="text-xl font-black text-primary">{attempts.length}</p>
            </div>
            <div className="bg-card border border-[var(--border)] rounded-2xl px-4 py-3 text-center shadow-[var(--card-shadow)]">
              <p className="text-[9px] font-black text-[var(--muted-foreground)] uppercase tracking-widest">ناجح</p>
              <p className="text-xl font-black text-[var(--status-success)]">{passCount}</p>
            </div>
            <div className="bg-card border border-[var(--border)] rounded-2xl px-4 py-3 text-center shadow-[var(--card-shadow)]">
              <p className="text-[9px] font-black text-[var(--muted-foreground)] uppercase tracking-widest">متوسط</p>
              <p className="text-xl font-black text-[var(--foreground)]">{avgPct}%</p>
            </div>
          </div>
        )}
      </motion.div>

      {/* ── Search & filter ── */}
      {!loading && attempts.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 group">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--muted-foreground)] opacity-50 group-focus-within:text-primary transition-colors" />
            <input
              type="text"
              placeholder="ابحث عن اختبار..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-12 pr-12 pl-4 rounded-2xl bg-card border-2 border-[var(--border)] focus:border-primary outline-none font-bold text-[var(--foreground)] text-sm transition-all shadow-sm"
            />
          </div>
          <div className="flex gap-2">
            {(["all", "passed", "failed"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  "h-12 px-5 rounded-2xl font-black text-sm border-2 transition-all",
                  filter === f
                    ? "bg-primary border-primary text-primary shadow-lg shadow-primary/20"
                    : "bg-card border-card-border text-muted-foreground hover:border-slate-200 shadow-card-shadow",
                )}
              >
                {f === "all" ? "الكل" : f === "passed" ? "✅ ناجح" : "❌ غير مجتاز"}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Content ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">
            جاري تحميل نتائجك...
          </p>
        </div>
      ) : attempts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center min-h-[40vh] text-center space-y-6 bg-card rounded-[3rem] border-2 border-dashed border-[var(--border)] p-10"
        >
          <div className="w-20 h-20 bg-[var(--muted)] rounded-full flex items-center justify-center">
            <FileText className="w-10 h-10 text-[var(--muted-foreground)] opacity-20" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-[var(--foreground)]">
              لا توجد اختبارات مجتازة بعد
            </h2>
            <p className="text-[var(--muted-foreground)] font-bold max-w-sm mx-auto">
              لم تكمل أي اختبار حتى الآن. ابدأ بالمذاكرة!
            </p>
          </div>
          <Button asChild className="h-12 px-8 rounded-2xl bg-primary hover:opacity-90 text-white font-black shadow-lg">
            <Link href="/my-courses">تصفح دوراتي</Link>
          </Button>
        </motion.div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[30vh] gap-4 text-center">
          <p className="text-slate-500 font-bold">لا توجد نتائج تطابق بحثك</p>
          <Button
            variant="ghost"
            onClick={() => { setSearch(""); setFilter("all"); }}
            className="text-primary font-bold"
          >
            إعادة التعيين
          </Button>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            initial="hidden"
            animate="show"
            variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.05 } } }}
            className="flex flex-col gap-3"
          >
            {currentItems.map((attempt) => {
              const quiz = attempt.quizzes;
              const title = quiz?.title_ar || quiz?.title || "اختبار محذوف";
              const ps = quiz?.passing_score ?? 50;
              const pct = attempt.percentage || 0;
              const isPassing = pct >= ps;

              const grade = pct >= 90 ? "ممتاز" : pct >= 80 ? "جيد جداً" : pct >= 65 ? "جيد" : pct >= 50 ? "مقبول" : "ضعيف";

              return (
                <motion.div
                  key={attempt.id}
                  variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                  whileHover={{ x: -4 }}
                  className="group relative bg-card rounded-xl border border-card-border shadow-card-shadow hover:shadow-md hover:border-slate-200 dark:hover:border-slate-700 transition-all duration-200 overflow-hidden flex flex-col md:flex-row"
                >
                  <div className={cn("shrink-0", isPassing ? "bg-emerald-500" : "bg-rose-500", "h-1 w-full md:h-auto md:w-1")} />

                  <div className="p-3.5 flex flex-col md:flex-row md:items-center gap-4 flex-1 min-w-0">
                    <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={cn("px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider border", isPassing ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:border-emerald-500/20" : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:border-rose-500/20")}>
                          {isPassing ? "✅ ناجح" : "❌ غير مجتاز"}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                          <Clock className="w-3 h-3" />
                          {new Date(attempt.submitted_at).toLocaleDateString("ar-EG")}
                        </span>
                      </div>
                      <h3 className="text-sm md:text-base font-black text-foreground leading-snug line-clamp-1">
                        {title}
                     </h3>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 bg-background py-2 px-4 rounded-xl border border-card-border">
                      <div className="text-center">
                        <p className="text-[8px] font-black text-slate-400 uppercase">الدرجة</p>
                        <p className="text-base font-black mt-0.5">
                          <span className={isPassing ? "text-emerald-600" : "text-rose-600"}>{attempt.total_score}</span>
                          <span className="text-[10px] text-slate-300"> /{attempt.max_score}</span>
                        </p>
                      </div>
                      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700" />
                      <div className="text-center">
                        <p className="text-[8px] font-black text-slate-400 uppercase">النسبة</p>
                        <p className={cn("text-base font-black mt-0.5", isPassing ? "text-emerald-600" : "text-rose-600")}>{pct}%</p>
                      </div>
                      <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 hidden sm:block" />
                      <div className="text-center hidden sm:block">
                        <p className="text-[8px] font-black text-muted-foreground uppercase">التقدير</p>
                        <p className="text-xs font-black text-foreground mt-1">{grade}</p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center justify-end">
                      <Button asChild className="w-full md:w-auto h-9 px-5 rounded-lg bg-background text-muted-foreground hover:bg-primary hover:text-primary font-black transition-all gap-1 text-xs group-hover:shadow-sm border border-card-border hover:border-primary">
                        <Link href={`/quizzes/${attempt.quiz_id}/results?attemptId=${attempt.id}`}>
                          التفاصيل
                          <ChevronLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>

          {totalPages > 1 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-center gap-2 mt-8">
              <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)} className="w-10 h-10 p-0 rounded-xl bg-card border-2 border-card-border">
                <ChevronRight className="w-4 h-4" />
              </Button>
              <div className="flex items-center gap-2 px-3">
                <span className="text-sm font-black text-foreground">{page}</span>
                <span className="text-[10px] font-bold text-muted-foreground">من</span>
                <span className="text-sm font-black text-muted-foreground">{totalPages}</span>
              </div>
              <Button variant="outline" disabled={page === totalPages} onClick={() => setPage(page + 1)} className="w-10 h-10 p-0 rounded-xl bg-card border-2 border-card-border">
                <ChevronLeft className="w-4 h-4" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
