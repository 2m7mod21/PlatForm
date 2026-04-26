"use client";

import { useState, useEffect } from "react";
import { getPendingEssayGrading, gradeEssayQuestion } from "@/app/actions/quiz";
import {
  FileText,
  CheckCircle2,
  Loader2,
  User,
  Clock,
  Send,
  ChevronDown,
  ChevronUp,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface PendingAttempt {
  id: string;
  student_id: string;
  quiz_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  submitted_at: string;
  status: string;
  total_time_seconds?: number;
  question_results: any;
  answers: any;
  quizzes?: { title_ar: string | null; title: string | null } | null;
  profiles?: { full_name: string | null } | null;
}

export default function AdminGradingPage() {
  const [loading, setLoading] = useState(true);
  const [attempts, setAttempts] = useState<PendingAttempt[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pointsMap, setPointsMap] = useState<Record<string, number>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const data = await getPendingEssayGrading();
      setAttempts(data as unknown as PendingAttempt[]);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function getEssayQuestions(attempt: PendingAttempt) {
    const results = attempt.question_results || {};
    return Object.entries(results)
      .filter(([, r]: any) => r.is_correct === null)
      .map(([qId, r]: any) => ({
        questionId: qId,
        answer: r.student_answer_display || attempt.answers?.[qId] || "—",
        currentPoints: r.earned_points || 0,
        timeSpent: r.time_spent || 0,
      }));
  }

  async function submitGrade(attempt: PendingAttempt, questionId: string, points: number, maxPoints: number) {
    if (points < 0 || points > maxPoints) {
      toast.error(`الدرجة يجب أن تكون بين 0 و ${maxPoints}`);
      return;
    }
    setGradingId(`${attempt.id}-${questionId}`);
    try {
      const result = await gradeEssayQuestion(attempt.id, questionId, points);
      if (result.success) {
        toast.success("تم التصحيح ✅");
        load();
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setGradingId(null);
    }
  }

  return (
    <div className="space-y-8 pb-20 rtl" dir="rtl">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between pb-6 border-b border-slate-200 dark:border-slate-800"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-amber-50 dark:bg-amber-500/10 rounded-2xl border border-amber-100 dark:border-amber-500/20 flex items-center justify-center">
            <FileText className="w-7 h-7 text-amber-600" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white">تصحيح الأسئلة المقالية</h1>
            <p className="text-slate-500 font-bold">تصحيح إجابات الطلاب للأسئلة المفتوحة</p>
          </div>
        </div>
        {!loading && (
          <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 rounded-2xl px-5 py-3 text-center">
            <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest">بانتظار التصحيح</p>
            <p className="text-2xl font-black text-amber-600">{attempts.length}</p>
          </div>
        )}
      </motion.div>

      {/* Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
          <Loader2 className="w-10 h-10 text-amber-500 animate-spin" />
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">جاري التحميل...</p>
        </div>
      ) : attempts.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center justify-center min-h-[40vh] gap-6 text-center bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800 p-16"
        >
          <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-500/10 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white">لا توجد أسئلة بانتظار التصحيح</h2>
            <p className="text-slate-400 font-bold">جميع الاختبارات تمت مراجعتها 🎉</p>
          </div>
        </motion.div>
      ) : (
        <div className="space-y-4">
          {attempts.map((attempt) => {
            const isOpen = expanded === attempt.id;
            const essayQs = getEssayQuestions(attempt);
            const title = attempt.quizzes?.title_ar || attempt.quizzes?.title || "اختبار";
            const studentName = attempt.profiles?.full_name || "طالب";

            return (
              <motion.div
                key={attempt.id}
                layout
                className="bg-white dark:bg-slate-900 rounded-[2rem] border-2 border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden"
              >
                {/* Card header */}
                <button
                  onClick={() => setExpanded(isOpen ? null : attempt.id)}
                  className="w-full p-6 flex items-center justify-between gap-4 text-right hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-xl text-slate-400">
                      {studentName.charAt(0)}
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-2 mb-0.5">
                        <h3 className="font-black text-slate-900 dark:text-white">{studentName}</h3>
                        <span className="text-[9px] font-black text-amber-600 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-100 dark:border-amber-500/20 uppercase">
                          {essayQs.length} مقالي بانتظار
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400">
                        <span className="flex items-center gap-1">
                          <FileText className="w-3 h-3" />
                          {title}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(attempt.submitted_at).toLocaleDateString("ar-EG")}
                        </span>
                        <span className="flex items-center gap-1">
                          <BarChart3 className="w-3 h-3" />
                          {attempt.total_score} / {attempt.max_score}
                        </span>
                        {attempt.total_time_seconds ? (
                          <span className="flex items-center gap-1 text-blue-500">
                            <Clock className="w-3 h-3" />
                            {Math.floor(attempt.total_time_seconds / 60)}د {attempt.total_time_seconds % 60}ث
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className={cn("text-slate-300 transition-transform", isOpen && "rotate-180")}>
                    <ChevronDown className="w-5 h-5" />
                  </div>
                </button>

                {/* Expanded grading area */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="border-t border-slate-100 dark:border-slate-800 overflow-hidden"
                    >
                      <div className="p-6 space-y-6">
                        {essayQs.map((q) => {
                          const key = `${attempt.id}-${q.questionId}`;
                          const pts = pointsMap[key] ?? q.currentPoints;
                          // Find max points from question_results (we store earned_points, need to find max from quiz)
                          // We'll allow grader to type any value
                          
                          return (
                            <div
                              key={q.questionId}
                              className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 space-y-4"
                            >
                              <div className="flex items-start gap-3">
                                <span className="text-[9px] font-black text-amber-600 bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 px-2.5 py-1 rounded-lg uppercase tracking-wider flex-shrink-0">
                                  مقالي
                                </span>
                                <div className="flex-1">
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center justify-between">
                                    <span>إجابة الطالب</span>
                                    <span className="flex items-center gap-1 text-slate-300">
                                      <Clock className="w-3 h-3" /> استغرق {q.timeSpent} ثانية
                                    </span>
                                  </p>
                                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 font-bold text-sm text-slate-800 dark:text-slate-300 leading-relaxed whitespace-pre-wrap min-h-[80px]">
                                    {q.answer}
                                  </div>
                                </div>
                              </div>

                              {/* Grading */}
                              <div className="flex items-center gap-4 pt-2 border-t border-slate-100 dark:border-slate-700">
                                <div className="flex items-center gap-3">
                                  <label className="text-[10px] font-black text-slate-400 uppercase">الدرجة</label>
                                  <input
                                    type="number"
                                    min={0}
                                    value={pts}
                                    onChange={(e) =>
                                      setPointsMap((prev) => ({ ...prev, [key]: +e.target.value }))
                                    }
                                    className="w-20 h-10 rounded-xl bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-center font-black text-base text-slate-900 dark:text-white outline-none focus:border-[var(--primary)]"
                                  />
                                </div>
                                <Button
                                  onClick={() => submitGrade(attempt, q.questionId, pts, 100)}
                                  disabled={gradingId === key}
                                  className="h-10 px-5 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-black gap-2"
                                >
                                  {gradingId === key ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Send className="w-4 h-4" />
                                  )}
                                  حفظ الدرجة
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
