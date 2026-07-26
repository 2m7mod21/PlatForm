"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Image from "next/image";
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Flag,
  X,
  Eye,
  BookOpen,
  Loader2,
  ShieldAlert,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { submitExamAction } from "@/app/actions/quiz";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { clearClientCache, buildScopedCacheKey } from "@/lib/client-cache";
import { 
  saveExamProgressAction, 
  getExamProgressAction, 
  clearExamProgressAction, 
  lockExamAction, 
  isExamLockedAction 
} from "@/app/actions/exam-persistence";


// ─── Types ──────────────────────────────────────────────────────────────────

export type QuestionType = "mcq" | "true_false" | "essay";

export interface ExamQuestion {
  id: string;
  type: QuestionType;
  prompt_ar: string;
  /** Array of plain strings for MCQ options */
  options?: string[];
  points: number;
  image_url?: string | null;
}

interface ExamPlayerProps {
  quizId: string;
  title?: string;
  durationMinutes?: number;
  questions?: ExamQuestion[];
  passingScore?: number; // percentage required to pass
  onComplete?: () => void;
}

// ─── Utility ────────────────────────────────────────────────────────────────

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ─── Component ──────────────────────────────────────────────────────────────

export function ExamPlayer({
  quizId,
  title: propsTitle,
  durationMinutes: propsDuration,
  questions: propsQuestions,
  onComplete,
}: ExamPlayerProps) {
  const router = useRouter();
  const supabase = createClient();
  const { user } = useAuth();


  // --- State ---
  const [loading, setLoading] = useState(!propsQuestions || propsQuestions.length === 0);
  const [quizInfo, setQuizInfo] = useState<{ title: string; duration: number } | null>(
    propsTitle ? { title: propsTitle, duration: propsDuration || 30 } : null
  );
  const [questions, setQuestions] = useState<ExamQuestion[]>(propsQuestions || []);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const answersRef = useRef<Record<string, string>>({}); // stable ref so handleSubmit doesn't re-create on every answer change
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [timeLeft, setTimeLeft] = useState((propsDuration || 30) * 60);
  const [warnings, setWarnings] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const submittedRef = useRef(false);
  const isLockedRef = useRef(false);

  // ── Time Tracking Refs ──
  const startTimeRef = useRef(Date.now());
  const questionStartTimeRef = useRef(Date.now());
  const timeSpentPerQuestion = useRef<Record<string, number>>({});

  // Function to capture time for the current question
  const captureCurrentQuestionTime = useCallback(() => {
    if (!questions[currentIdx]) return;
    const qId = questions[currentIdx].id;
    const elapsed = Math.floor((Date.now() - questionStartTimeRef.current) / 1000);
    timeSpentPerQuestion.current[qId] = (timeSpentPerQuestion.current[qId] || 0) + elapsed;
    questionStartTimeRef.current = Date.now();
  }, [currentIdx, questions]);

  // ── Fetch Logic if props are missing ──────────────────────────────────
  useEffect(() => {
    async function loadQuiz() {
      try {
        setLoading(true);

        if (propsQuestions && propsQuestions.length > 0) {
          setLoading(false);
          return;
        }

        // 1. Fetch Quiz Info
        const { data: qInfo } = await supabase
          .from("quizzes")
          .select("title, title_ar, duration_minutes")
          .eq("id", quizId)
          .single();
        
        if (qInfo) {
          setQuizInfo({ title: qInfo.title_ar || qInfo.title || "الاختبار", duration: qInfo.duration_minutes });
          setTimeLeft(qInfo.duration_minutes * 60);
        }

        // 3. Fetch Questions
        const { data: qData } = await supabase
          .from("questions")
          .select("*")
          .eq("quiz_id", quizId)
          .order("order_index", { ascending: true });
        
        if (qData) {
          const mapped = qData.map((q: Record<string, unknown>) => ({
            id: q.id as string,
            type: q.type as QuestionType,
            prompt_ar: q.prompt_ar as string,
            options: Array.isArray(q.options)
              ? q.options.map((o: unknown) => (typeof o === "string" ? o : String(o)))
              : [],
            points: (q.points as number) || 1,
            image_url: (q.image_url as string) || null
          }));
          setQuestions(mapped);
        }
      } catch (err) {
        toast.error("فشل في تحميل الاختبار");
      } finally {
        setLoading(false);
      }
    }

    loadQuiz();
  }, [quizId, propsQuestions, supabase, router]);

  // ── Submit ─────────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    // Use ref as the main guard — NOT isSubmitting state (which causes re-render loops)
    if (submittedRef.current) return;
    submittedRef.current = true;
    setIsSubmitting(true);

    // Final time capture
    captureCurrentQuestionTime();
    const total_time_seconds = Math.floor((Date.now() - startTimeRef.current) / 1000);

    try {
      // Use answersRef.current so this callback is stable and doesn't depend on `answers` state
      const result = await submitExamAction(quizId, answersRef.current, {
        total_time_seconds,
        time_per_question: timeSpentPerQuestion.current
      });
      if (!result.success) {
        toast.error(result.error || "حدث خطأ أثناء التسليم");
        submittedRef.current = false;
        setIsSubmitting(false);
        return;
      }

      if (result.alreadyCompleted) {
        toast.info("لقد أكملت هذا الاختبار مسبقاً");
      } else {
        toast.success("✅ تم تسليم الاختبار بنجاح!");
      }

      if (onComplete) onComplete();

      if (user?.id) {
        clearClientCache(buildScopedCacheKey("exam_results", user.id));
      }

      // Fire-and-forget: clear Redis progress without blocking redirect
      clearExamProgressAction(quizId).catch(() => {});

      // Redirect immediately to results
      router.push(
        `/quizzes/${quizId}/results${result.attemptId ? `?attemptId=${result.attemptId}` : ""}`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "حدث خطأ غير متوقع";
      toast.error(message);
      submittedRef.current = false;
      setIsSubmitting(false);
    }
  // answersRef.current is read at call-time, so `answers` is NOT a dep — this callback is now stable
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizId, router, onComplete, captureCurrentQuestionTime, user?.id]);

  // ── Effect 1: Init persistence ONCE when questions are ready ──────────────
  // This runs only once (or when quizId changes). It must NOT re-run on answer
  // changes, which is why `answers` and `handleSubmit` are deliberately excluded.
  useEffect(() => {
    if (loading || questions.length === 0) return;

    async function initPersistence() {
        // 1. Check if exam is locked in Redis
        const isLocked = await isExamLockedAction(quizId);
        if (isLocked) {
            isLockedRef.current = true;
            if (!submittedRef.current) {
                toast.error("لقد قمت بمغادرة الاختبار مسبقاً وتم إغلاقه.");
                handleSubmit();
            }
            return;
        }

        // 2. Try to resume from Redis
        const saved = await getExamProgressAction(quizId);
        if (saved) {
            setAnswers(saved.answers);
            answersRef.current = saved.answers;
            setTimeLeft(saved.timeLeft);
        } else {
            // First time starting — set initial time
            const durationSeconds = (quizInfo?.duration || propsDuration || 30) * 60;
            setTimeLeft(durationSeconds);
            await saveExamProgressAction(quizId, {}, durationSeconds);
        }
    }

    initPersistence();
  // handleSubmit is stable (no `answers` dep). quizInfo?.duration & propsDuration
  // don't change mid-exam. This effect intentionally runs only on mount/quizId change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, questions.length, quizId]);

  // ── Effect 2: Timer — runs once, never re-mounts on answer changes ─────────
  useEffect(() => {
    if (loading || questions.length === 0) return;

    const timerId = setInterval(() => {
      if (submittedRef.current) {
        clearInterval(timerId);
        return;
      }
      setTimeLeft(prev => {
          if (prev <= 1) {
              clearInterval(timerId);
              if (!submittedRef.current) {
                  toast.error("انتهى الوقت! يتم التسليم الآن...");
                  handleSubmit();
              }
              return 0;
          }
          return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  // handleSubmit is now stable (no `answers` dep) — safe to include without re-mounts
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, questions.length, quizId, handleSubmit]);

  // ── Effect 3: Periodic save (debounced) — uses answersRef to avoid issues ──
  useEffect(() => {
    if (loading || questions.length === 0 || isSubmitting || submittedRef.current) return;
    
    const saveToRedis = async () => {
        // Use answersRef.current so we always save the latest answers
        await saveExamProgressAction(quizId, answersRef.current, timeLeft);
    };

    const debounce = setTimeout(saveToRedis, 5000);
    return () => clearTimeout(debounce);
  }, [answers, timeLeft, quizId, loading, questions.length, isSubmitting]);

  useEffect(() => {
    if (loading || questions.length === 0) return;
    const lockKey = `exam_locked_${quizId}`;

    const onVisibilityChange = () => {
      if (document.hidden && !submittedRef.current) {
        setWarnings((w) => {
          const next = w + 1;
          if (next >= 3) {
            toast.error("تجاوزت الحد المسموح من الخروج! سيتم تسليم الاختبار تلقائياً.");
            localStorage.setItem(lockKey, "true");
            handleSubmit();
          } else {
            toast.warning(`تحذير ${next}/3: إياك ومغادرة نافذة الاختبار!`);
          }
          return next;
        });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const handleBeforeUnload = async () => {
      if (!submittedRef.current) {
        await lockExamAction(quizId);
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [loading, questions.length, quizId, handleSubmit]);

  const currentQ = questions[currentIdx];
  const answeredCount = Object.values(answers).filter(Boolean).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  // ── Answer helpers ─────────────────────────────────────────────────────
  const setAnswer = (val: string) => {
    if (!currentQ) return;
    setAnswers((prev) => {
      const next = { ...prev, [currentQ.id]: val };
      answersRef.current = next;
      return next;
    });
  };

  const toggleFlag = () => {
    if (!currentQ) return;
    setFlagged((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }));
  };

  const goTo = (idx: number) => {
    if (idx === currentIdx) return;
    captureCurrentQuestionTime();
    setCurrentIdx(Math.max(0, Math.min(questions.length - 1, idx)));
  };

  // ─── Render ───────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-20 bg-[var(--background)]">
        <Loader2 className="w-10 h-10 animate-spin text-blue-600 mb-4" />
        <p className="text-[var(--foreground)] font-black text-xs animate-pulse tracking-widest uppercase">جاري تحميل الاختبار...</p>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[var(--background)] flex flex-col rtl relative overflow-hidden" dir="rtl">
      {/* ── Header ── */}
      <header className="sticky top-0 z-50 bg-[var(--card)] supports-[backdrop-filter]:bg-[var(--card)]/85 supports-[backdrop-filter]:backdrop-blur-md border-b border-[var(--border)] h-16 flex items-center px-4 md:px-6 justify-between gap-4 shadow-sm shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-600/20">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0 text-right">
            <h1 className="text-xs font-black text-[var(--foreground)] leading-tight truncate max-w-[150px] md:max-w-sm">
              {quizInfo?.title || propsTitle}
            </h1>
            <p className="text-[9px] text-[var(--muted-foreground)] font-black uppercase tracking-widest leading-none mt-1">
              سؤال {currentIdx + 1} من {questions.length}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {warnings > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 bg-rose-50 dark:bg-rose-500/10 text-rose-600 px-3 py-1.5 rounded-xl border border-rose-100 dark:border-rose-500/20 text-[10px] font-black">
              <ShieldAlert className="w-3.5 h-3.5" />
              {warnings}/3
            </div>
          )}
          <div className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs tabular-nums border transition-colors",
              timeLeft < 120
                ? "bg-rose-50 dark:bg-rose-500/10 text-rose-600 border-rose-100 dark:border-rose-500/20 animate-pulse"
                : "bg-[var(--muted)] text-[var(--foreground)] border-[var(--border)]",
            )}>
            <Clock className="w-4 h-4" />
            {formatTime(timeLeft)}
          </div>
          <button onClick={() => setShowSidebar(true)} className="w-9 h-9 lg:hidden rounded-xl bg-[var(--muted)] border border-[var(--border)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors">
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── Progress bar ── */}
      <div className="h-1 bg-[var(--muted)] shrink-0">
        <motion.div animate={{ width: `${progress}%` }} className="h-full bg-blue-600 transition-all duration-300" />
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 w-full max-w-[2000px] mx-auto flex flex-col lg:flex-row gap-8 px-4 md:px-8 lg:px-12 py-4 md:py-10 overflow-y-auto no-scrollbar min-h-[85vh]">
        {/* Desktop Sidebar Navigator */}
        <aside className="hidden lg:flex w-80 flex-col gap-6 bg-[var(--card)] rounded-[2.5rem] border border-[var(--border)] shadow-xl p-6 self-start sticky top-24 shrink-0">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
            <h3 className="text-sm font-black text-[var(--foreground)] tracking-tight">خريطة الأسئلة</h3>
            <span className="text-[10px] font-black bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 px-2 py-1 rounded-lg">
              {questions.length} أسئلة
            </span>
          </div>
          
          <div className="grid grid-cols-5 gap-2.5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                onClick={() => goTo(i)}
                className={cn(
                  "aspect-square rounded-2xl font-black text-sm border-2 relative transition-all duration-300 hover:scale-105 flex items-center justify-center",
                  currentIdx === i
                    ? "bg-gradient-to-br from-blue-600 to-blue-700 border-blue-600 text-white shadow-lg shadow-blue-600/30"
                    : answers[q.id]
                    ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                    : "bg-[var(--muted)] border-[var(--border)] text-[var(--muted-foreground)] hover:border-blue-400 hover:bg-[var(--accent)]",
                )}
              >
                {i + 1}
                {flagged[q.id] && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center bg-amber-500 border-2 border-[var(--card)] rounded-full shadow-sm">
                    <Flag className="w-2.5 h-2.5 text-white" />
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="bg-[var(--muted)] p-4 rounded-2xl space-y-3 text-[11px] font-bold text-[var(--muted-foreground)] mt-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-3.5 h-3.5 rounded-md bg-blue-600 shadow-sm shadow-blue-600/40" />
                <span>السؤال الحالي</span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-3.5 h-3.5 rounded-md bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/30" />
                <span>تمت الإجابة</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-3.5 h-3.5 rounded-md border-2 border-[var(--border)] bg-[var(--card)]" />
                <span>لم تتم الإجابة</span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-3.5 h-3.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/40 flex items-center justify-center"><Flag className="w-2 h-2 text-white" /></div>
                <span>مؤجل</span>
              </div>
            </div>
          </div>
          
          <Button onClick={() => setShowReview(true)} className="w-full h-14 mt-auto rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-xl shadow-blue-650 transition-all active:scale-[0.98]">
            مراجعة وتسليم
          </Button>
        </aside>

        {/* Main Question Column */}
        <main className="flex-1 max-w-full w-full mx-auto md:mx-0 pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentQ.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.2 }}
              className="bg-[var(--card)] rounded-[2.5rem] border border-[var(--border)] shadow-xl overflow-hidden relative"
            >
              <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 opacity-80" />
              
              {/* Question header */}
              <div className="p-6 md:p-10 space-y-8">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center font-black text-2xl shadow-xl shadow-blue-600/30 flex-shrink-0">
                    {currentIdx + 1}
                  </div>
                  <div>
                    <span className={cn(
                        "text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-xl border inline-block mb-1",
                        currentQ.type === "mcq" ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-400 dark:border-indigo-500/20" :
                        currentQ.type === "true_false" ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20" :
                        "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20",
                      )}>
                      {currentQ.type === "mcq" ? "اختيار من متعدد" : currentQ.type === "true_false" ? "صواب / خطأ" : "سؤال مقالي"}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-bold text-[var(--muted-foreground)]">
                      <Award className="w-3.5 h-3.5" />
                      {currentQ.points} درجات
                    </div>
                  </div>
                </div>
                <button 
                  onClick={toggleFlag} 
                  className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300", 
                    flagged[currentQ.id] 
                      ? "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 shadow-inner" 
                      : "bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--accent)] hover:text-[var(--foreground)]"
                  )} 
                  title="وضع علامة للمراجعة"
                >
                  <Flag className={cn("w-5 h-5", flagged[currentQ.id] && "fill-current")} />
                </button>
              </div>

              <h2 className="text-xl md:text-2xl lg:text-3xl font-black text-[var(--foreground)] leading-[1.6] text-right break-words">
                {currentQ.prompt_ar}
              </h2>

              {currentQ.image_url && (
                <div 
                  className="rounded-3xl overflow-hidden border-4 border-[var(--border)] bg-[var(--card)] shadow-sm cursor-pointer group relative w-fit max-w-full"
                  onClick={() => setExpandedImage(currentQ.image_url!)}
                >
                  <Image
                    src={currentQ.image_url}
                    alt="مرفق السؤال"
                    width={500}
                    height={300}
                    className="max-h-64 md:max-h-80 object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
                    <span className="text-white bg-black/50 px-4 py-2 rounded-xl backdrop-blur-sm font-bold text-xs flex items-center gap-2">
                      <Eye className="w-4 h-4" /> تكبير الصورة
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 md:px-10 pb-10 space-y-6">
              {currentQ.type === "mcq" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(currentQ.options || []).map((optText, idx) => {
                    const isSelected = answers[currentQ.id] === optText;
                    return (
                      <button key={idx} onClick={() => setAnswer(optText)} className={cn(
                          "group w-full flex items-center gap-5 p-5 rounded-2xl border-2 text-right transition-all duration-300 relative overflow-hidden",
                          isSelected 
                            ? "bg-blue-50 dark:bg-blue-500/10 border-blue-500 text-blue-900 dark:text-blue-100 shadow-md shadow-blue-500/10" 
                            : "bg-[var(--muted)] border-[var(--border)] text-[var(--foreground)] hover:border-blue-400 hover:bg-[var(--accent)]",
                        )}>
                        <div className={cn(
                          "w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all duration-305",
                          isSelected ? "border-blue-500 bg-blue-500" : "border-slate-300 dark:border-slate-600 group-hover:border-blue-400"
                        )}>
                          {isSelected && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-2.5 h-2.5 rounded-full bg-white" />}
                        </div>
                        <span className="flex-1 font-bold text-base md:text-lg leading-relaxed">{optText}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQ.type === "true_false" && (
                <div className="grid grid-cols-2 gap-6">
                  {[
                    { val: "true", label: "صحيح", icon: CheckCircle2, color: "emerald" },
                    { val: "false", label: "خطأ", icon: X, color: "rose" },
                  ].map(({ val, label, icon: Icon, color }) => {
                    const isSelected = answers[currentQ.id] === val;
                    return (
                      <motion.button key={val} whileHover={{ y: -4 }} whileTap={{ scale: 0.96 }} onClick={() => setAnswer(val)} className={cn(
                          "flex flex-col items-center gap-4 py-8 rounded-[2rem] border-2 font-black text-xl transition-all duration-300",
                          isSelected 
                            ? (color === "emerald" ? "bg-emerald-600 border-emerald-500 text-white shadow-xl shadow-emerald-600/20" : "bg-rose-600 border-rose-500 text-white shadow-xl shadow-rose-600/20") 
                            : "bg-[var(--muted)] border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--accent)] hover:border-[var(--muted-foreground)]/30",
                        )}>
                        <Icon className={cn("w-14 h-14", isSelected ? "text-white" : (color === "emerald" ? "text-emerald-500" : "text-rose-500"))} />
                        <span>{label}</span>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {currentQ.type === "essay" && (
                <Textarea 
                  placeholder="اكتب إجابتك التفصيلية هنا... (سيتم تقييمها يدوياً)" 
                  className="min-h-[200px] text-base md:text-lg font-bold p-6 rounded-3xl border-2 border-[var(--border)] bg-[var(--muted)] focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 leading-relaxed resize-none transition-all shadow-inner text-[var(--foreground)]" 
                  value={answers[currentQ.id] || ""} 
                  onChange={(e) => setAnswer(e.target.value)} 
                />
              )}
            </div>

            <div className="px-6 md:px-10 py-6 bg-[var(--muted)] border-t border-[var(--border)] flex items-center justify-between gap-4 shrink-0 rounded-b-[2.5rem]">
              <Button variant="outline" onClick={() => goTo(currentIdx - 1)} disabled={currentIdx === 0} className="h-12 px-6 rounded-2xl font-black text-[var(--foreground)] hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 disabled:opacity-0 border-2 gap-2 transition-all">
                <ChevronRight className="w-5 h-5" /> السؤال السابق
              </Button>

              <div className="hidden md:flex flex-1 max-w-xs mx-auto gap-2 overflow-hidden justify-center items-center">
                {questions.slice(Math.max(0, currentIdx - 2), Math.min(questions.length, currentIdx + 3)).map((q) => {
                    const actualIdx = questions.indexOf(q);
                    return <div key={q.id} className={cn("h-2 rounded-full transition-all duration-300", actualIdx === currentIdx ? "w-8 bg-gradient-to-r from-blue-600 to-indigo-600" : (answers[q.id] ? "w-2 bg-emerald-500" : "w-2 bg-[var(--border)]"))} />
                })}
              </div>

              {currentIdx < questions.length - 1 ? (
                <Button onClick={() => goTo(currentIdx + 1)} className="h-12 px-8 rounded-2xl font-black bg-blue-600 hover:bg-blue-700 text-white gap-2 transition-all shadow-lg active:scale-95">
                  السؤال التالي <ChevronLeft className="w-5 h-5" />
                </Button>
              ) : (
                <Button onClick={() => setShowReview(true)} className="h-12 px-8 rounded-2xl font-black bg-emerald-600 hover:bg-emerald-700 text-white gap-2 transition-all shadow-lg shadow-emerald-600/20 active:scale-95">
                  إنهاء وتسليم <CheckCircle2 className="w-5 h-5" />
                </Button>
              )}
            </div>
          </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* ── Review overlay ── */}
      <AnimatePresence>
        {showReview && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/70 backdrop-blur-md" onClick={() => setShowReview(false)} />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative w-full max-w-lg bg-[var(--card)] border border-[var(--border)] rounded-[2rem] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
                <h2 className="text-lg font-black text-[var(--foreground)]">ملخص الاختبار</h2>
                <button onClick={() => setShowReview(false)} className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-500 transition-colors"><X className="w-4 h-4" /></button>
              </div>

              <div className="p-6 grid grid-cols-3 gap-3 shrink-0">
                {[
                  { label: "إجمالي", val: questions.length, color: "text-[var(--foreground)]", bg: "bg-[var(--muted)]" },
                  { label: "تم حلها", val: answeredCount, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-500/10" },
                  { label: "متبقية", val: questions.length - answeredCount, color: "text-rose-600", bg: "bg-rose-50 dark:bg-rose-500/10" },
                ].map((s) => (
                  <div key={s.label} className={cn("p-4 rounded-2xl text-center transition-colors", s.bg)}>
                    <p className="text-[9px] font-black text-[var(--muted-foreground)] uppercase tracking-widest mb-1">{s.label}</p>
                    <p className={cn("text-xl font-black", s.color)}>{s.val}</p>
                  </div>
                ))}
              </div>

              <div className="px-6 pb-6 flex-1 overflow-y-auto no-scrollbar">
                <p className="text-[9px] font-black text-[var(--muted-foreground)] uppercase tracking-widest mb-4">قائمة الأسئلة</p>
                <div className="flex flex-wrap gap-2">
                  {questions.map((q, i) => (
                    <button key={q.id} onClick={() => { goTo(i); setShowReview(false); }} className={cn(
                        "w-10 h-10 rounded-xl font-black text-xs border-2 relative transition-all",
                        currentIdx === i 
                          ? "bg-blue-600 border-blue-600 text-white" 
                          : answers[q.id] 
                            ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400" 
                            : "bg-[var(--muted)] border-[var(--border)] text-[var(--muted-foreground)] hover:border-blue-400",
                      )}>{i + 1}</button>
                  ))}
                </div>
              </div>

              <div className="p-6 pt-0 shrink-0">
                {questions.length - answeredCount > 0 && (
                  <div className="flex items-center gap-2 bg-amber-50 dark:bg-amber-500/10 text-amber-750 dark:text-amber-400 px-4 py-3 rounded-xl mb-4 border border-amber-200 dark:border-amber-500/20 text-[10px] font-bold">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" /> لديك {questions.length - answeredCount} سؤال غير مجاب
                  </div>
                )}
                <div className="flex items-center gap-3 mt-2">
                  <Button onClick={() => setShowReview(false)} disabled={isSubmitting} variant="outline" className="flex-1 h-14 rounded-2xl font-black text-sm border-2 text-[var(--foreground)] hover:bg-[var(--muted)]">
                    هراجع
                  </Button>
                  <Button onClick={handleSubmit} disabled={isSubmitting} className="flex-[2] h-14 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-lg shadow-blue-600/20 gap-3">
                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                    {isSubmitting ? "جاري التسليم..." : "هسلم علطول"}
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Sidebar: navigator ── */}
      <AnimatePresence>
        {showSidebar && (
          <div className="fixed inset-0 z-[200] flex justify-end">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => setShowSidebar(false)} />
            <motion.div initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} className="relative w-80 bg-[var(--card)] h-full border-r border-[var(--border)] shadow-2xl p-6 flex flex-col gap-6 overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[var(--foreground)]">الأسئلة</h3>
                <button onClick={() => setShowSidebar(false)} className="w-8 h-8 rounded-xl bg-[var(--muted)] flex items-center justify-center text-[var(--muted-foreground)] hover:text-rose-500"><X className="w-4 h-4" /></button>
              </div>
              <div className="flex flex-wrap gap-2">
                {questions.map((q, i) => (
                  <button key={q.id} onClick={() => { goTo(i); setShowSidebar(false); }} className={cn(
                    "w-11 h-11 rounded-xl font-black text-xs border-2 transition-all",
                    currentIdx === i 
                      ? "bg-blue-600 border-blue-600 text-white" 
                      : answers[q.id] 
                        ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400" 
                        : "bg-[var(--muted)] border-[var(--border)] text-[var(--muted-foreground)] hover:border-blue-400",
                  )}>{i + 1}</button>
                ))}
              </div>
              <div className="mt-auto">
                <Button onClick={() => { setShowSidebar(false); setShowReview(true); }} className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs">مراجعة وتسليم</Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Expanded Image Viewer ── */}
      <AnimatePresence>
        {expandedImage && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 md:p-10" onClick={() => setExpandedImage(null)}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-950/90 backdrop-blur-xl" />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative z-10 w-full max-w-6xl max-h-[85vh] flex items-center justify-center">
              <button 
                onClick={(e) => { e.stopPropagation(); setExpandedImage(null); }}
                className="absolute -top-12 right-0 md:-right-12 md:top-0 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-rose-500 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <Image 
                src={expandedImage} 
                alt="مرفق مكبر" 
                width={1600}
                height={1000}
                className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl" 
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
