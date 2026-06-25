"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { getExamResults } from "@/app/actions/quiz";
import {
  Loader2,
  Trophy,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Target,
  BarChart3,
  Award,
  Sparkles,
  BookOpen,
  ArrowRight,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

// ─── Content component (uses searchParams hook) ──────────────────────────────

function ResultsContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const quizId = params.id as string;
  const attemptId = searchParams.get("attemptId") || undefined;

  const [data, setData] = useState<Awaited<ReturnType<typeof getExamResults>> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const result = await getExamResults(quizId, attemptId);
        setData(result);
      } catch (err) {
        console.error("[Results] fetch error:", err);
        setData(null);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [quizId, attemptId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6">
        <div className="relative">
          <div className="w-14 h-14 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
          <Trophy className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-indigo-600 animate-pulse" />
        </div>
        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">جاري تحميل نتائجك...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-6 text-center p-6">
        <div className="w-24 h-24 bg-slate-50 dark:bg-slate-900 rounded-[2.5rem] flex items-center justify-center text-slate-300 border-2 border-dashed border-slate-200 dark:border-slate-800">
          <AlertCircle className="w-12 h-12" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 dark:text-white">لم يتم العثور على النتائج</h2>
        <p className="text-slate-400 font-bold">تأكد من إكمال الاختبار أولاً أو تواصل مع المسؤول.</p>
        <Button asChild className="h-12 px-8 rounded-2xl bg-indigo-600 hover:bg-indigo-700 font-black text-white">
          <Link href="/quizzes">العودة للاختبارات</Link>
        </Button>
      </div>
    );
  }

  const { quiz, attempt, questions } = data;
  const isPassing = attempt.is_passing;

  const grade =
    attempt.percentage >= 90
      ? "ممتاز"
      : attempt.percentage >= 80
      ? "جيد جداً"
      : attempt.percentage >= 65
      ? "جيد"
      : attempt.percentage >= 50
      ? "مقبول"
      : "ضعيف";

  const correctCount = Object.values(attempt.question_results).filter(
    (r) => r.is_correct === true,
  ).length;
  const totalGradable = Object.values(attempt.question_results).filter(
    (r) => r.is_correct !== null,
  ).length;

  return (
    <div className="w-full max-w-[2000px] mx-auto space-y-6 pb-20 pt-4 md:pt-6 rtl px-4 md:px-8 lg:px-12" dir="rtl">
      {/* ── Back nav ── */}
      <div className="flex items-center justify-between py-2 md:py-4">
        <Link
          href="/exam-results"
          className="inline-flex items-center gap-2 text-[10px] md:text-xs font-black text-slate-500 hover:text-primary transition-colors"
        >
          <div className="w-7 h-7 md:w-8 md:h-8 rounded-lg md:rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-center">
            <ArrowRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
          </div>
          سجل الاختبارات
        </Link>
        <div className="flex items-center gap-2 text-[9px] md:text-[10px] font-black text-slate-400 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 px-2.5 py-1.5 rounded-lg md:rounded-xl shadow-sm">
          <Clock className="w-3 md:w-3.5 h-3 md:h-3.5" />
          {new Date(attempt.submitted_at).toLocaleString("ar-EG", {
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-5 md:gap-8 items-stretch px-0 md:px-8">
        {/* ── Sidebar ── */}
        <div className="w-full lg:w-[380px] shrink-0 space-y-5 lg:sticky lg:top-24">
          {/* ── Score card ── */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full bg-white dark:bg-slate-900 rounded-[2rem] md:rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden text-center"
          >
            <div
              className={cn(
                "h-1.5",
                isPassing
                  ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                  : "bg-gradient-to-r from-rose-500 to-orange-400",
              )}
            />
            <div className="p-6 md:p-10 space-y-5 md:space-y-6">
              {/* Icon */}
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className={cn(
                  "mx-auto w-20 h-20 md:w-24 md:h-24 rounded-3xl md:rounded-[2.5rem] flex items-center justify-center relative",
                  isPassing ? "bg-amber-50 dark:bg-amber-500/10" : "bg-slate-50 dark:bg-slate-800",
                )}
              >
                <Trophy className={cn("w-10 h-10 md:w-12 md:h-12", isPassing ? "text-amber-500" : "text-slate-300")} />
                {isPassing && (
                  <div className="absolute -inset-1 border-2 border-dashed border-amber-200 dark:border-amber-500/30 rounded-full animate-spin [animation-duration:10s] motion-reduce:animate-none" />
                )}
              </motion.div>

              <div className="space-y-2 md:space-y-3">
                <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                  {quiz.title}
                </h1>
                {isPassing ? (
                  <div className="inline-flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-4 py-1.5 rounded-full font-black text-[11px] md:text-xs border border-emerald-100 dark:border-emerald-500/20">
                    <Sparkles className="w-3.5 h-3.5" />
                    اجتزت الاختبار بنجاح 🎉
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 px-4 py-1.5 rounded-full font-black text-[11px] md:text-xs border border-rose-100 dark:border-rose-500/20">
                    <AlertCircle className="w-3.5 h-3.5" />
                    لم تجتز الاختبار هذه المرة
                  </div>
                )}
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-2.5 md:gap-3 mt-4 md:mt-6">
                {[
                  {
                    icon: Target,
                    label: "الدرجة",
                    color: "text-indigo-500",
                    val: (
                      <span>
                        <span className={cn("text-xl md:text-2xl font-black", isPassing ? "text-emerald-600" : "text-rose-600")}>
                          {attempt.total_score}
                        </span>
                        <span className="text-xs text-slate-300"> / {attempt.max_score}</span>
                      </span>
                    ),
                  },
                  {
                    icon: BarChart3,
                    label: "النسبة",
                    color: "text-blue-500",
                    val: <span className="text-xl md:text-2xl font-black text-slate-900 dark:text-white">{attempt.percentage}%</span>,
                  },
                  {
                    icon: Award,
                    label: "التقدير",
                    color: "text-purple-500",
                    val: <span className="text-lg md:text-xl font-black text-slate-900 dark:text-white">{grade}</span>,
                  },
                  {
                    icon: CheckCircle2,
                    label: "صحيح/إجمالي",
                    color: "text-emerald-500",
                    val: (
                      <span className="text-lg md:text-xl font-black text-slate-900 dark:text-white">
                        {correctCount}/{totalGradable}
                      </span>
                    ),
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="bg-slate-50/50 dark:bg-slate-800/40 p-4 md:p-5 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col items-center gap-1 md:gap-2"
                  >
                    <s.icon className={cn("w-4 h-4 md:w-5 md:h-5", s.color)} />
                    <p className="text-[8px] md:text-[9px] font-black text-slate-400 uppercase tracking-widest">{s.label}</p>
                    {s.val}
                  </div>
                ))}
              </div>

              {/* Full width time */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center">
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest">الوقت المستهلك</p>
                </div>
                <span className="text-sm md:text-base font-black text-slate-900 dark:text-white">
                  {Math.floor(attempt.total_time_seconds / 60)}د {attempt.total_time_seconds % 60}ث
                </span>
              </div>
            </div>
          </motion.div>

          {/* ── Actions ── */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 px-4 md:px-0">
            <Button asChild className="h-12 md:h-14 rounded-2xl bg-primary hover:opacity-90 text-white font-black w-full shadow-lg shadow-primary/20 text-sm md:text-base">
              <Link href="/quizzes">متابعة الاختبارات</Link>
            </Button>
            <Button asChild variant="outline" className="h-12 md:h-14 rounded-2xl border-2 font-black w-full text-sm md:text-base">
              <Link href="/exam-results">سجل الاختبارات</Link>
            </Button>
          </div>
        </div>

        {/* ── Question review ── */}
        <div className="flex-1 w-full min-w-0 space-y-4 md:space-y-5">
          <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white flex items-center gap-3 px-1">
            <BookOpen className="w-5 h-5 text-primary" />
            مراجعة الإجابات
          </h2>

          {quiz.show_answers ? (
            <div className="space-y-3 md:space-y-4">
              {questions.map((q, idx) => {
                const result = attempt.question_results[q.id];
                const isCorrect = result?.is_correct;
                const earned = result?.earned_points || 0;
                const studentAns = result?.student_answer_display || "لم تتم الإجابة";
                const correctAns = result?.correct_answer_display || "—";
                const timeSpent = result?.time_spent || 0;

                return (
                  <motion.div
                    key={q.id}
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                    className={cn(
                      "bg-white dark:bg-slate-900 rounded-[1.5rem] md:rounded-[2rem] border-2 shadow-sm overflow-hidden",
                      isCorrect === true
                        ? "border-emerald-100 dark:border-emerald-500/20"
                        : isCorrect === false
                        ? "border-rose-100 dark:border-rose-500/20"
                        : "border-amber-100 dark:border-amber-500/20",
                    )}
                  >
                    <div className="p-5 md:p-8 space-y-4 md:space-y-5">
                      {/* Question header */}
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1">
                          <span className="w-7 h-7 md:w-8 md:h-8 rounded-lg bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center font-black text-[10px] md:text-xs flex-shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                "text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded",
                                q.type === "mcq"
                                  ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600"
                                  : q.type === "true_false"
                                  ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600"
                                  : "bg-amber-50 dark:bg-amber-500/10 text-amber-600",
                              )}>
                                {q.type === "mcq" ? "اختيارات" : q.type === "true_false" ? "صواب/خطأ" : "مقالي"}
                              </span>
                              <p className="text-sm font-black text-slate-500 dark:text-slate-400 leading-none">
                                {earned} / {q.points} درجة
                              </p>
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" /> استغرق {timeSpent} ثانية
                            </p>
                          </div>
                        </div>

                        {/* Verdict icon */}
                        <div className="flex-shrink-0">
                          {isCorrect === true && <CheckCircle2 className="w-7 h-7 text-emerald-500" />}
                          {isCorrect === false && <XCircle className="w-7 h-7 text-rose-500" />}
                          {isCorrect === null && (
                            <span className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[10px] font-black px-2.5 py-1 rounded-lg border border-amber-100 dark:border-amber-500/20">
                              <Clock className="w-3.5 h-3.5" />
                              بانتظار التصحيح
                            </span>
                          )}
                        </div>
                      </div>

                    {/* Question text */}
                    <h3 className="text-lg font-black text-slate-900 dark:text-white leading-relaxed">
                      {q.prompt_ar}
                    </h3>

                    {/* Optional image */}
                    {q.image_url && (
                      <div className="rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-slate-50">
                        <img
                          src={q.image_url}
                          alt="صورة السؤال"
                          className="w-full max-h-72 object-contain"
                        />
                      </div>
                    )}

                    {/* Answers comparison */}
                    {q.type !== "essay" && (
                      <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-slate-50 dark:border-slate-800">
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">إجابتك</p>
                          <div
                            className={cn(
                              "p-4 rounded-xl font-bold text-sm border",
                              isCorrect === true
                                ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-100 dark:border-emerald-500/20"
                                : isCorrect === false
                                ? "bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-100 dark:border-rose-500/20"
                                : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-100 dark:border-slate-700",
                            )}
                          >
                            {studentAns}
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الإجابة الصحيحة</p>
                          <div className="p-4 rounded-xl font-bold text-sm bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-500/20">
                            {correctAns}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Essay answer */}
                    {q.type === "essay" && (
                      <div className="space-y-1.5 pt-4 border-t border-slate-50 dark:border-slate-800">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">إجابتك</p>
                        <div className="p-4 rounded-xl font-bold text-sm bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-100 dark:border-slate-700 whitespace-pre-wrap leading-relaxed min-h-[80px]">
                          {studentAns}
                        </div>
                        {result?.is_correct === null && (
                          <p className="text-[10px] font-black text-amber-600 dark:text-amber-400">
                            ⏳ سيتم إضافة درجة هذا السؤال بعد تصحيح المعلم
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-[2rem] border-2 border-slate-100 dark:border-slate-800 p-8 md:p-12 text-center space-y-4">
            <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-[2rem] flex items-center justify-center mx-auto mb-2 border border-slate-100 dark:border-slate-700">
              <Lock className="w-10 h-10 text-slate-300 dark:text-slate-500" />
            </div>
            <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white">الإجابات مخفية</h3>
            <p className="text-sm font-bold text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
              تم إخفاء تفاصيل الإجابات الصحيحة لهذا الاختبار بواسطة المعلم. يمكنك الاكتفاء بمعرفة نتيجتك النهائية من البطاقة الجانبية.
            </p>
          </div>
        )}
      </div>
    </div>
  </div>
  );
}

// ─── Page wrapper with Suspense (required for useSearchParams) ───────────────

export default function ExamResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }
    >
      <ResultsContent />
    </Suspense>
  );
}
