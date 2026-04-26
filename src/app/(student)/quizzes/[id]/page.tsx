"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ExamPlayer, type ExamQuestion } from "@/components/quiz/ExamPlayer";
import { checkExamAttempt } from "@/app/actions/quiz";
import { createClient } from "@/lib/supabase/client";
import {
  Loader2,
  AlertCircle,
  Trophy,
  CheckCircle2,
  BarChart3,
  Award,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export default function TakeExamPage() {
  const params = useParams();
  const quizId = params.id as string;
  const supabase = createClient();

  const [quiz, setQuiz] = useState<any>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [existingAttempt, setExistingAttempt] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function init() {
      if (!quizId) return;
      try {
        setLoading(true);

        // 1. Check for existing attempt FIRST (server action)
        const attemptCheck = await checkExamAttempt(quizId);
        if (attemptCheck.completed && attemptCheck.attempt) {
          setExistingAttempt(attemptCheck.attempt);
          // Fetch quiz title for display
          const { data: q } = await supabase
            .from("quizzes")
            .select("title_ar, title, passing_score")
            .eq("id", quizId)
            .single();
          if (q) setQuiz(q);
          return;
        }

        // 2. Fetch quiz data
        const { data: quizData, error: quizErr } = await supabase
          .from("quizzes")
          .select("id, title_ar, title, duration_minutes, max_score, passing_score, status")
          .eq("id", quizId)
          .single();

        if (quizErr || !quizData) {
          setError("الاختبار غير موجود أو غير متاح حالياً");
          return;
        }

        if (quizData.status !== "published") {
          setError("هذا الاختبار ليس متاحاً بعد");
          return;
        }

        setQuiz(quizData);

        // 3. Fetch questions (options stored as JSON array of strings)
        const { data: qData, error: qErr } = await supabase
          .from("questions")
          .select("id, type, prompt_ar, options, points, image_url, order_index")
          .eq("quiz_id", quizId)
          .order("order_index", { ascending: true });

        if (qErr || !qData || qData.length === 0) {
          setError("لا توجد أسئلة في هذا الاختبار");
          return;
        }

        // Map questions: normalize options to string[]
        const mapped: ExamQuestion[] = qData.map((q: any) => ({
          id: q.id,
          type: q.type,
          prompt_ar: q.prompt_ar,
          options: Array.isArray(q.options)
            ? q.options.map((o: any) => (typeof o === "string" ? o : String(o)))
            : [],
          points: q.points || 1,
          image_url: q.image_url || null,
        }));

        setQuestions(mapped);
      } catch (err: any) {
        setError(err.message || "حدث خطأ أثناء التحميل");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [quizId]);

  // ── Loading ────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-6">
        <div className="relative">
          <div className="w-14 h-14 border-4 border-[var(--primary-soft)] border-t-[var(--primary)] rounded-full animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-2 h-2 bg-[var(--primary)] rounded-full animate-ping" />
          </div>
        </div>
        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">
          جاري تجهيز الاختبار...
        </p>
      </div>
    );
  }

  // ── Error ──────────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-6 text-center p-6">
        <div className="w-20 h-20 bg-rose-50 dark:bg-rose-500/10 rounded-3xl flex items-center justify-center border border-rose-100 dark:border-rose-500/20">
          <AlertCircle className="w-10 h-10 text-rose-500" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">{error}</h2>
          <p className="text-slate-400 font-bold">يرجى العودة والمحاولة مجدداً</p>
        </div>
        <Button asChild className="h-12 px-8 rounded-2xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-black">
          <Link href="/dashboard">العودة للرئيسية</Link>
        </Button>
      </div>
    );
  }

  // ── Already completed ──────────────────────────────────────────────────
  if (existingAttempt) {
    const earned = existingAttempt.total_score || 0;
    const maxScore = existingAttempt.max_score || 0;
    const percent = existingAttempt.percentage || 0;
    const passingScore = quiz?.passing_score || 50;
    const isPassing = percent >= passingScore;

    const grade =
      percent >= 90
        ? "ممتاز"
        : percent >= 80
        ? "جيد جداً"
        : percent >= 65
        ? "جيد"
        : percent >= 50
        ? "مقبول"
        : "ضعيف";

    return (
      <div className="min-h-[80vh] flex items-center justify-center p-6 rtl" dir="rtl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden"
        >
          {/* Top accent */}
          <div
            className={cn(
              "h-2 w-full",
              isPassing ? "bg-gradient-to-r from-emerald-500 to-teal-400" : "bg-gradient-to-r from-rose-500 to-orange-400",
            )}
          />

          <div className="p-8 md:p-10 text-center space-y-6">
            {/* Trophy */}
            <div
              className={cn(
                "w-20 h-20 mx-auto rounded-[1.5rem] flex items-center justify-center",
                isPassing ? "bg-amber-50 dark:bg-amber-500/10" : "bg-slate-50 dark:bg-slate-800",
              )}
            >
              <Trophy className={cn("w-10 h-10", isPassing ? "text-amber-500" : "text-slate-300")} />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-black text-slate-900 dark:text-white">
                {quiz?.title_ar || quiz?.title || "الاختبار"}
              </h1>
              <span className="inline-flex items-center gap-2 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 px-4 py-1.5 rounded-full text-sm font-black border border-amber-100 dark:border-amber-500/20">
                <CheckCircle2 className="w-4 h-4" />
                لقد أكملت هذا الاختبار مسبقاً
              </span>
            </div>

            {/* Score grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <BarChart3 className="w-5 h-5 text-indigo-500 mb-1 mx-auto" />
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">الدرجة</p>
                <p className="text-xl font-black">
                  <span className={isPassing ? "text-emerald-600" : "text-rose-600"}>{earned}</span>
                  <span className="text-xs text-slate-300"> / {maxScore}</span>
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <Award className="w-5 h-5 text-purple-500 mb-1 mx-auto" />
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">النسبة</p>
                <p className="text-xl font-black text-slate-900 dark:text-white">{percent}%</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <Sparkles className="w-5 h-5 text-amber-500 mb-1 mx-auto" />
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">التقدير</p>
                <p className="text-base font-black text-slate-900 dark:text-white">{grade}</p>
              </div>
            </div>

            {/* Pass/Fail badge */}
            {isPassing ? (
              <div className="inline-flex items-center gap-2 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-5 py-2 rounded-full font-black text-sm border border-emerald-100 dark:border-emerald-500/20">
                <Sparkles className="w-4 h-4" />
                اجتزت الاختبار بنجاح 🎉
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 px-5 py-2 rounded-full font-black text-sm border border-rose-100 dark:border-rose-500/20">
                <AlertCircle className="w-4 h-4" />
                لم تجتز الاختبار هذه المرة
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                asChild
                className="flex-1 h-12 rounded-2xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-black gap-2"
              >
                <Link href={`/quizzes/${quizId}/results?attemptId=${existingAttempt.id}`}>
                  <BookOpen className="w-4 h-4" />
                  عرض التفاصيل والإجابات
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="flex-1 h-12 rounded-2xl border-2 font-black"
              >
                <Link href="/quizzes">كل الاختبارات</Link>
              </Button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // ── Exam player ────────────────────────────────────────────────────────
  if (!quiz || questions.length === 0) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-6 text-center p-6">
        <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-3xl flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-700">
          <AlertCircle className="w-10 h-10 text-slate-300" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">
            لا توجد أسئلة في هذا الاختبار
          </h2>
          <p className="text-slate-400 font-bold">يرجى التواصل مع المسؤول</p>
        </div>
        <Button asChild className="h-12 px-8 rounded-2xl font-black bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)]">
          <Link href="/dashboard">العودة للرئيسية</Link>
        </Button>
      </div>
    );
  }

  return (
    <ExamPlayer
      quizId={quizId}
      title={quiz.title_ar || quiz.title}
      durationMinutes={quiz.duration_minutes || 30}
      questions={questions}
      passingScore={quiz.passing_score || 50}
    />
  );
}
