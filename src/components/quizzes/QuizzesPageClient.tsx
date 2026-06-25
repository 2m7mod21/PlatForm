"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  BrainCircuit,
  PlayCircle,
  BookOpen,
  Clock,
  HelpCircle,
  CheckCircle2,
  Loader2,
  Search,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { readClientCache, writeClientCache, buildScopedCacheKey } from "@/lib/client-cache";
import { getQuizzesDataAction, QuizzesPayload, QuizItem, invalidateQuizzesCache } from "@/app/actions/quizzes-data";
import { RefreshCw } from "lucide-react";

const QUIZZES_SWR_TTL_MS = 60 * 1000; // 60s polling

export function QuizzesPageClient({ initialData }: { initialData: QuizzesPayload | null }) {
  const { profile } = useAuth();

  const [loading, setLoading] = useState(!initialData);
  const [quizzes, setQuizzes] = useState<QuizItem[]>(initialData?.quizzes || []);
  const [search, setSearch] = useState("");

  const cacheKey = profile?.id ? buildScopedCacheKey("quizzes-swr", profile.id) : "";

  const fetchQuizzes = useCallback(async (isSilent: boolean) => {
    if (!profile) return;
    if (!isSilent) setLoading(true);

    try {
      const data = await getQuizzesDataAction();
      if (data) {
        setQuizzes(data.quizzes);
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
      setQuizzes(initialData.quizzes);
      writeClientCache(cacheKey, initialData);
      setLoading(false);

      const ageMs = Date.now() - (initialData.fetchedAt || 0);
      if (ageMs > QUIZZES_SWR_TTL_MS) {
        void fetchQuizzes(true);
      }
    } else {
      const cached = readClientCache<QuizzesPayload>(cacheKey, Infinity);
      if (cached.data) {
        setQuizzes(cached.data.quizzes);
      }
      void fetchQuizzes(!cached.data);
    }

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchQuizzes(true);
      }
    }, QUIZZES_SWR_TTL_MS);

    return () => clearInterval(intervalId);
  }, [profile, initialData, fetchQuizzes, cacheKey]);

  // Keep original logic where we might filter out taken exams depending on requirements,
  // but let's actually let the search handle filtering. The original code did filter them out before render,
  // but let's show them as completed like the UI expects:
  const filtered = quizzes.filter((q) => {
    const title = (q.title_ar || q.title || "").toLowerCase();
    return title.includes(search.toLowerCase());
  });

  const completedCount = quizzes.filter((q) => q.attempt).length;

  return (
    <div className="space-y-8 pb-20 rtl" dir="rtl">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-2 h-10 bg-primary rounded-full" />
            <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              الاختبارات
            </h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-bold text-lg">
            اختبر معلوماتك وقس مستواك
          </p>
        </div>

          <div className="flex items-center gap-3">
            <Button 
               variant="outline" 
               size="sm" 
               onClick={async () => {
                  if (profile?.id) {
                     setLoading(true);
                     await invalidateQuizzesCache(profile.id);
                     await fetchQuizzes(false);
                  }
               }}
               className="h-10 rounded-xl px-4 text-xs font-black gap-2 border-slate-200 dark:border-slate-800 hover:bg-primary hover:text-white transition-all shadow-sm"
            >
               <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
               تحديث البيانات
            </Button>
            {!loading && quizzes.length > 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 text-center shadow-sm">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">أكملت</p>
                <p className="text-xl font-black text-primary">
                  {completedCount} / {quizzes.length}
                </p>
              </div>
            )}
          </div>
      </div>

      {/* ── Search ── */}
      <div className="relative group max-w-lg">
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-primary transition-colors" />
        <input
          type="text"
          placeholder="ابحث عن اختبار..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-13 py-3.5 pr-12 pl-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 focus:border-primary outline-none font-bold text-slate-900 dark:text-white text-sm transition-all shadow-sm"
        />
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">
            جاري التحميل...
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-6 text-center bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-12">
          <BrainCircuit className="w-16 h-16 text-slate-200 dark:text-slate-700" />
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">
              {quizzes.length === 0 ? "لا توجد اختبارات متاحة" : "لا توجد نتائج مطابقة"}
            </h2>
            <p className="text-slate-400 font-bold">
              {quizzes.length === 0
                ? "سيتم إضافة اختبارات قريباً"
                : "جرّب بحثاً مختلفاً"}
            </p>
          </div>
        </div>
      ) : (
        <div
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filtered.map((quiz) => {
            const title = quiz.title_ar || quiz.title || "اختبار";
            const isCompleted = !!quiz.attempt;
            const pct = quiz.attempt?.percentage || 0;
            const isPassing = quiz.attempt?.is_passing || false;

            return (
              <div
                key={quiz.id}
                className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 flex flex-col overflow-hidden"
              >
                {/* Top bar */}
                {isCompleted && (
                  <div className={cn("h-1.5", isPassing ? "bg-emerald-500" : "bg-rose-500")} />
                )}

                <div className="p-7 space-y-5 flex-1">
                  {/* Icon + status */}
                  <div className="flex items-start justify-between">
                    <div className="w-14 h-14 rounded-[1.25rem] bg-primary flex items-center justify-center border border-primary/20 group-hover:rotate-6 transition-transform duration-500">
                      <BrainCircuit className="w-7 h-7 text-primary" />
                    </div>
                    {isCompleted ? (
                      <div
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black border",
                          isPassing
                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 border-emerald-100 dark:border-emerald-500/20"
                            : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 border-rose-100 dark:border-rose-500/20",
                        )}
                      >
                        {isPassing ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                        {isPassing ? "مجتاز" : "غير مجتاز"}
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 px-3 py-1.5 rounded-full text-xs font-black border border-blue-100 dark:border-blue-500/20">
                        <PlayCircle className="w-3.5 h-3.5" />
                        متاح
                      </div>
                    )}
                  </div>

                  {/* Title */}
                  <h3 className="font-black text-xl text-slate-900 dark:text-white leading-tight line-clamp-2 min-h-[3.5rem] group-hover:text-primary transition-colors">
                    {title}
                  </h3>

                  {/* Meta */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Clock className="w-3 h-3" />
                        <span className="text-[9px] font-black uppercase tracking-wider">الوقت</span>
                      </div>
                      <p className="font-black text-slate-900 dark:text-white text-sm">
                        {quiz.duration_minutes} دقيقة
                      </p>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <HelpCircle className="w-3 h-3" />
                        <span className="text-[9px] font-black uppercase tracking-wider">أسئلة</span>
                      </div>
                      <p className="font-black text-slate-900 dark:text-white text-sm">
                        {quiz.questionsCount} سؤال
                      </p>
                    </div>
                  </div>

                  {/* Score (if completed) */}
                  {isCompleted && quiz.attempt && (
                    <div
                      className={cn(
                        "flex items-center justify-between px-4 py-3 rounded-2xl border",
                        isPassing
                          ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20"
                          : "bg-rose-50 dark:bg-rose-500/10 border-rose-100 dark:border-rose-500/20",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Trophy
                          className={cn(
                            "w-4 h-4",
                            isPassing ? "text-emerald-500" : "text-rose-500",
                          )}
                        />
                        <span className="text-xs font-black text-slate-500 dark:text-slate-400">درجتك</span>
                      </div>
                      <span
                        className={cn(
                          "text-lg font-black",
                          isPassing ? "text-emerald-600" : "text-rose-600",
                        )}
                      >
                        {quiz.attempt.total_score}
                        <span className="text-sm text-slate-300"> / {quiz.attempt.max_score}</span>
                        <span className="text-sm mr-2">({pct}%)</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* CTA */}
                <div className="px-7 pb-7">
                  {!isCompleted ? (
                    <Button
                      asChild
                      className="w-full h-14 rounded-[1.5rem] font-black text-base bg-slate-900 dark:bg-primary hover:opacity-90 text-white shadow-lg gap-2 active:scale-95 transition-all"
                    >
                      <Link href={`/quizzes/${quiz.id}`}>
                        <PlayCircle className="w-5 h-5" />
                        ابدأ الاختبار
                      </Link>
                    </Button>
                  ) : (
                    <Button
                      asChild
                      variant="outline"
                      className="w-full h-14 rounded-[1.5rem] font-black text-base border-2 gap-2 active:scale-95 transition-all"
                    >
                      <Link href={`/quizzes/${quiz.id}/results?attemptId=${quiz.attempt?.id}`}>
                        <BookOpen className="w-5 h-5" />
                        عرض النتيجة
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
