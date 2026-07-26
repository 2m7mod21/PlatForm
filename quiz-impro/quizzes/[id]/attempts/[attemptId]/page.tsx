"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { getQuizAttemptDetailsAdmin } from "@/app/actions/admin";
import {
  Loader2,
  ArrowRight,
  Clock,
  CheckCircle2,
  XCircle,
  Trophy,
  User,
  Calendar,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function AttemptDetailsPage() {
  const params = useParams();
  const quizId = params.id as string;
  const attemptId = params.attemptId as string;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const res = await getQuizAttemptDetailsAdmin(attemptId);
        if (res.success) {
          setData(res);
        } else {
          toast.error(res.error || "فشل في تحميل التفاصيل");
        }
      } catch (err) {
        toast.error("حدث خطأ ما");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [attemptId]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
        <p className="text-slate-400 font-bold animate-pulse">جاري تحميل التفاصيل...</p>
      </div>
    );
  }

  if (!data || !data.attempt) {
    return (
      <div className="text-center py-20">
        <AlertCircle className="w-16 h-16 text-slate-200 mx-auto mb-4" />
        <h2 className="text-2xl font-black text-slate-900 dark:text-white">النتيجة غير موجودة</h2>
        <Link href={`/admin/quizzes/${quizId}/attempts`} className="text-[var(--primary)] font-bold mt-4 block underline">العودة للنتائج</Link>
      </div>
    );
  }

  const { attempt, questions } = data;
  const results = attempt.question_results || {};
  const studentAnswers = attempt.answers || {};
  const isPassing = attempt.percentage >= (attempt.quizzes?.passing_score || 50);

  return (
    <div className="space-y-8 pb-20 rtl" dir="rtl">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <Link
            href={`/admin/quizzes/${quizId}/attempts`}
            className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-[var(--primary)] transition-all shadow-sm"
          >
            <ArrowRight className="w-6 h-6" />
          </Link>
          <div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">تفاصيل محاولة الطالب</h1>
            <p className="text-slate-500 font-bold">{attempt.quizzes?.title_ar || attempt.quizzes?.title}</p>
          </div>
        </div>

        <div className={cn(
          "px-6 py-3 rounded-2xl border-2 flex items-center gap-3",
          isPassing ? "bg-emerald-50 border-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:border-emerald-500/20" : "bg-rose-50 border-rose-100 text-rose-600 dark:bg-rose-500/10 dark:border-rose-500/20"
        )}>
          {isPassing ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
          <span className="text-xl font-black">{isPassing ? "ناجح" : "راسب"}</span>
        </div>
      </div>

      {/* ── Summary Stats ── */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard icon={<User className="text-blue-500" />} label="الطالب" value={attempt.profiles?.full_name} subValue={attempt.profiles?.phone} />
        <StatCard icon={<Trophy className="text-amber-500" />} label="الدرجة الكلية" value={`${attempt.total_score} / ${attempt.max_score}`} subValue={`${attempt.percentage}%`} />
        <StatCard icon={<Clock className="text-indigo-500" />} label="الوقت الكلي" value={formatTime(attempt.total_time_seconds || 0)} subValue="مدة الحل" />
        <StatCard icon={<Calendar className="text-slate-500" />} label="تاريخ التسليم" value={new Date(attempt.submitted_at).toLocaleDateString("ar-EG")} subValue={new Date(attempt.submitted_at).toLocaleTimeString("ar-EG", { hour: '2-digit', minute: '2-digit' })} />
      </div>

      {/* ── Questions Review ── */}
      <div className="space-y-6">
        <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-3">
          <div className="w-1.5 h-6 bg-[var(--primary)] rounded-full" />
          مراجعة الأسئلة
        </h2>

        {questions.map((q: any, idx: number) => {
          const res = results[q.id] || {};
          const studentAns = studentAnswers[q.id];
          const isCorrect = res.is_correct;
          const timeSpent = res.time_spent || 0;

          return (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className={cn(
                "bg-white dark:bg-slate-900 rounded-[2rem] border-2 p-6 shadow-sm overflow-hidden relative",
                isCorrect === true ? "border-emerald-100 dark:border-emerald-500/20" : isCorrect === false ? "border-rose-100 dark:border-rose-500/20" : "border-slate-100 dark:border-slate-800"
              )}
            >
              {/* Question Header */}
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="flex gap-4">
                  <span className="w-10 h-10 shrink-0 bg-slate-50 dark:bg-slate-800 rounded-xl flex items-center justify-center font-black text-slate-400">
                    {idx + 1}
                  </span>
                  <div className="space-y-1">
                    <div className="text-lg font-bold text-slate-900 dark:text-white leading-relaxed" dangerouslySetInnerHTML={{ __html: q.prompt_ar || q.content || q.title }} />
                    <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                      <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {formatTime(timeSpent)}</span>
                      <span>•</span>
                      <span>الدرجة: {res.earned_points || 0} / {q.points || 1}</span>
                    </div>
                  </div>
                </div>
                
                {isCorrect === true ? (
                  <div className="bg-emerald-500 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-sm shadow-emerald-500/20">
                    <CheckCircle2 className="w-3.5 h-3.5" /> صحيحة
                  </div>
                ) : isCorrect === false ? (
                  <div className="bg-rose-500 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shadow-sm shadow-rose-500/20">
                    <XCircle className="w-3.5 h-3.5" /> خاطئة
                  </div>
                ) : null}
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {Array.isArray(q.options) && q.options.map((opt: string, oIdx: number) => {
                  const isStudentChoice = studentAns === opt;
                  const isCorrectAnswer = q.correct_answer === opt;
                  
                  return (
                    <div
                      key={oIdx}
                      className={cn(
                        "p-4 rounded-2xl border-2 transition-all flex items-center gap-3",
                        isCorrectAnswer ? "bg-emerald-50 border-emerald-500/30 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/40" : 
                        isStudentChoice && !isCorrectAnswer ? "bg-rose-50 border-rose-500/30 text-rose-700 dark:bg-rose-500/10 dark:border-rose-500/40" :
                        "bg-slate-50 dark:bg-slate-800/50 border-transparent text-slate-600 dark:text-slate-400"
                      )}
                    >
                      <div className={cn(
                        "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0",
                        isCorrectAnswer ? "bg-emerald-500 border-emerald-500 text-white" :
                        isStudentChoice ? "bg-rose-500 border-rose-500 text-white" :
                        "bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600"
                      )}>
                        {isCorrectAnswer ? <CheckCircle2 className="w-4 h-4" /> : isStudentChoice ? <XCircle className="w-4 h-4" /> : null}
                      </div>
                      <span className="font-bold">{opt}</span>
                    </div>
                  );
                })}
              </div>

              {/* Essay Answer Display */}
              {q.type === 'essay' && (
                <div className="space-y-3">
                   <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700">
                      <p className="text-xs font-black text-slate-400 mb-2 uppercase tracking-widest">إجابة الطالب:</p>
                      <p className="font-bold text-slate-900 dark:text-white whitespace-pre-wrap">{studentAns || "لم تتم الإجابة"}</p>
                   </div>
                   {q.correct_answer && (
                     <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-500/5 border-2 border-emerald-100 dark:border-emerald-500/10">
                        <p className="text-xs font-black text-emerald-500 mb-2 uppercase tracking-widest">الإجابة النموذجية:</p>
                        <p className="font-bold text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">{q.correct_answer}</p>
                     </div>
                   )}
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, subValue }: any) {
  return (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-2xl flex items-center justify-center">
          {icon}
        </div>
        <div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
          <p className="text-lg font-black text-slate-900 dark:text-white leading-tight">{value}</p>
          {subValue && <p className="text-[11px] font-bold text-slate-500 mt-0.5">{subValue}</p>}
        </div>
      </div>
    </div>
  );
}

function formatTime(seconds: number) {
  if (!seconds) return "0 ث";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins > 0) return `${mins} د ${secs} ث`;
  return `${secs} ث`;
}
