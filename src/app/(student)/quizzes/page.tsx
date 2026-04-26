"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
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
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface QuizItem {
  id: string;
  title_ar: string | null;
  title: string | null;
  duration_minutes: number;
  max_score: number;
  passing_score: number;
  status: "draft" | "published";
  course_id: string | null;
  questionsCount: number;
  attempt?: {
    id: string;
    total_score: number;
    max_score: number;
    percentage: number;
    is_passing: boolean;
  } | null;
}

export default function QuizzesPage() {
  const { profile } = useAuth();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function load() {
      if (!profile) return;
      try {
        // 1. Fetch published quizzes
        const { data: qData } = await supabase
          .from("quizzes")
          .select("id, title_ar, title, duration_minutes, max_score, passing_score, status, course_id")
          .eq("status", "published")
          .order("created_at", { ascending: false });

        if (!qData || qData.length === 0) {
          setQuizzes([]);
          return;
        }

        // 2. Fetch question counts per quiz
        const { data: qCounts } = await supabase
          .from("questions")
          .select("quiz_id")
          .in("quiz_id", qData.map((q: { id: string }) => q.id));

        const countMap: Record<string, number> = {};
        (qCounts || []).forEach((r: { quiz_id: string }) => {
          countMap[r.quiz_id] = (countMap[r.quiz_id] || 0) + 1;
        });

        // 3. Fetch student's existing attempts
        const { data: attempts } = await supabase
          .from("quiz_attempts")
          .select("id, quiz_id, total_score, max_score, percentage")
          .eq("student_id", profile.id)
          .in("quiz_id", qData.map((q: { id: string }) => q.id));

        const attemptMap: Record<string, any> = {};
        (attempts || []).forEach((a: any) => {
          attemptMap[a.quiz_id] = a;
        });

        // 4. Merge
        const merged: QuizItem[] = (qData || []).map((q: any) => {
          const att = attemptMap[q.id];
          const ps = q.passing_score || 50;
          return {
            id: q.id,
            title_ar: q.title_ar,
            title: q.title,
            duration_minutes: q.duration_minutes || 30,
            max_score: q.max_score || 0,
            passing_score: ps,
            status: q.status,
            course_id: q.course_id,
            questionsCount: countMap[q.id] || 0,
            attempt: att
              ? {
                  id: att.id,
                  total_score: att.total_score || 0,
                  max_score: att.max_score || 1,
                  percentage: att.percentage || 0,
                  is_passing: (att.percentage || 0) >= ps,
                }
              : null,
          };
        });

        setQuizzes(merged);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [profile]);

  const filtered = quizzes.filter((q) => {
    const title = (q.title_ar || q.title || "").toLowerCase();
    return title.includes(search.toLowerCase());
  });

  const completedCount = quizzes.filter((q) => q.attempt).length;

  return (
    <div className="space-y-8 pb-20 rtl" dir="rtl">
      {/* ── Header ── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800"
      >
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="w-2 h-10 bg-[var(--primary)] rounded-full" />
            <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">
              الاختبارات
            </h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-bold text-lg">
            اختبر معلوماتك وقس مستواك
          </p>
        </div>

        {!loading && quizzes.length > 0 && (
          <div className="flex items-center gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-5 py-3 text-center shadow-sm">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">أكملت</p>
              <p className="text-xl font-black text-[var(--primary)]">
                {completedCount} / {quizzes.length}
              </p>
            </div>
          </div>
        )}
      </motion.div>

      {/* ── Search ── */}
      <div className="relative group max-w-lg">
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors" />
        <input
          type="text"
          placeholder="ابحث عن اختبار..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-13 py-3.5 pr-12 pl-4 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 focus:border-[var(--primary)] outline-none font-bold text-slate-900 dark:text-white text-sm transition-all shadow-sm"
        />
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
          <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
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
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } }}
          className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {filtered.map((quiz) => {
            const title = quiz.title_ar || quiz.title || "اختبار";
            const isCompleted = !!quiz.attempt;
            const pct = quiz.attempt?.percentage || 0;
            const isPassing = quiz.attempt?.is_passing || false;

            return (
              <motion.div
                key={quiz.id}
                variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } }}
                whileHover={{ y: -8 }}
                className="group relative bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-2xl transition-all duration-500 flex flex-col overflow-hidden"
              >
                {/* Top bar */}
                {isCompleted && (
                  <div className={cn("h-1.5", isPassing ? "bg-emerald-500" : "bg-rose-500")} />
                )}

                <div className="p-7 space-y-5 flex-1">
                  {/* Icon + status */}
                  <div className="flex items-start justify-between">
                    <div className="w-14 h-14 rounded-[1.25rem] bg-[var(--primary-soft)] flex items-center justify-center border border-[var(--primary)]/20 group-hover:rotate-6 transition-transform duration-500">
                      <BrainCircuit className="w-7 h-7 text-[var(--primary)]" />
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
                  <h3 className="font-black text-xl text-slate-900 dark:text-white leading-tight line-clamp-2 min-h-[3.5rem] group-hover:text-[var(--primary)] transition-colors">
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
                      className="w-full h-14 rounded-[1.5rem] font-black text-base bg-slate-900 dark:bg-[var(--primary)] hover:opacity-90 text-white shadow-lg gap-2 active:scale-95 transition-all"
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
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
