"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Loader2, BrainCircuit, LogIn, CheckCircle2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExamPlayer, type ExamQuestion } from "@/components/quiz/ExamPlayer";
import { checkExamAttempt } from "@/app/actions/quiz";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export default function PublicQuizPage() {
  const { id } = useParams();
  const router = useRouter();
  const { profile, isLoading: authLoading } = useAuth();
  const supabase = createClient();

  const [quiz, setQuiz] = useState<any>(null);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [attempted, setAttempted] = useState(false);
  const [attemptData, setAttemptData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    async function load() {
      try {
        // Fetch quiz by ID (is_public check)
        const { data: quizData, error: quizErr } = await supabase
          .from("quizzes")
          .select("id, title_ar, title, duration_minutes, passing_score, max_score, is_public, status")
          .eq("id", id as string)
          .maybeSingle();

        if (quizErr || !quizData) {
          setError("الاختبار غير موجود");
          setLoading(false);
          return;
        }

        if (!quizData.is_public || quizData.status !== "published") {
          setError("هذا الاختبار غير متاح للوصول الخارجي");
          setLoading(false);
          return;
        }

        setQuiz(quizData);

        // Fetch questions
        const { data: qData } = await supabase
          .from("questions")
          .select("id, type, prompt_ar, options, points, image_url, order_index")
          .eq("quiz_id", id as string)
          .order("order_index", { ascending: true });

        setQuestions((qData || []).map((q: any) => ({
          id: q.id,
          type: q.type,
          prompt_ar: q.prompt_ar,
          options: Array.isArray(q.options) ? q.options.map((o: any) => String(o)) : [],
          points: q.points || 1,
          image_url: q.image_url || null,
        })));

        // Check attempt if logged in
        if (profile) {
          const result = await checkExamAttempt(id as string);
          if (result.completed) {
            setAttempted(true);
            setAttemptData(result.attempt);
          }
        }
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [id, profile, authLoading]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-amber-500" />
          <p className="text-slate-500 font-bold">جاري تحميل الاختبار...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950 p-4" dir="rtl">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto">
            <BrainCircuit className="w-8 h-8 text-slate-300" />
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">{error}</h1>
          <p className="text-slate-400 font-bold text-sm">قد يكون الرابط غير صحيح أو أن الاختبار لم يعد متاحاً.</p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/">الصفحة الرئيسية</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Not logged in
  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-50/50 to-white dark:from-slate-950 dark:to-slate-900 p-4" dir="rtl">
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl p-10 max-w-md w-full text-center space-y-8">
          <div className="w-20 h-20 bg-amber-50 dark:bg-amber-500/10 rounded-[2rem] flex items-center justify-center mx-auto">
            <BrainCircuit className="w-10 h-10 text-amber-500" />
          </div>
          <div className="space-y-3">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">{quiz?.title_ar || quiz?.title}</h1>
            <p className="text-slate-400 font-bold">يجب تسجيل الدخول أولاً للوصول إلى هذا الاختبار</p>
            <div className="flex items-center justify-center gap-4 text-sm font-bold text-slate-500">
              <span>{questions.length} سؤال</span>
              <span className="w-1 h-1 rounded-full bg-slate-300"></span>
              <span>{quiz?.duration_minutes} دقيقة</span>
            </div>
          </div>
          <div className="space-y-3">
            <Button
              asChild
              className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-black text-lg gap-2 shadow-xl shadow-amber-500/20"
            >
              <Link href={`/login?redirect=/quiz/${id}`}>
                <LogIn className="w-5 h-5" />
                تسجيل الدخول للبدء
              </Link>
            </Button>
            <Button asChild variant="ghost" className="w-full h-12 rounded-2xl font-bold text-slate-400">
              <Link href="/register">إنشاء حساب جديد</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Already attempted
  if (attempted && attemptData) {
    const pct = attemptData.percentage || 0;
    const passed = pct >= (quiz?.passing_score || 50);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-50/30 to-white dark:from-slate-950 dark:to-slate-900 p-4" dir="rtl">
        <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl p-10 max-w-lg w-full text-center space-y-8">
          <div className={cn("w-20 h-20 rounded-[2rem] flex items-center justify-center mx-auto", passed ? "bg-amber-50 dark:bg-amber-500/10" : "bg-slate-50 dark:bg-slate-800")}>
            <Trophy className={cn("w-10 h-10", passed ? "text-amber-500" : "text-slate-300")} />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white">{quiz?.title_ar || quiz?.title}</h1>
            <p className="text-slate-400 font-bold">لقد أكملت هذا الاختبار مسبقاً</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <div className="bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl px-6 py-4 text-center">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">الدرجة</p>
              <p className="text-3xl font-black mt-1">
                <span className={passed ? "text-emerald-600" : "text-rose-600"}>{attemptData.total_score}</span>
                <span className="text-base text-slate-300"> / {attemptData.max_score}</span>
              </p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl px-6 py-4 text-center">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">النسبة</p>
              <p className={cn("text-3xl font-black mt-1", passed ? "text-emerald-600" : "text-rose-600")}>{pct}%</p>
            </div>
          </div>
          {passed ? (
            <div className="inline-flex items-center gap-2 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 px-5 py-2 rounded-full font-black text-sm border border-emerald-100 dark:border-emerald-500/20">
              <CheckCircle2 className="w-4 h-4" /> اجتزت الاختبار بنجاح
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 bg-rose-50 dark:bg-rose-500/10 text-rose-600 px-5 py-2 rounded-full font-black text-sm border border-rose-100 dark:border-rose-500/20">
              لم تجتز الاختبار — يمكنك مراجعة إجاباتك
            </div>
          )}
          <Button asChild variant="outline" className="h-12 px-8 rounded-2xl border-2 font-black">
            <Link href={`/quizzes/${quiz.id}/results?attemptId=${attemptData.id}`}>عرض النتيجة التفصيلية</Link>
          </Button>
        </div>
      </div>
    );
  }

  // Exam player
  if (started) {
    return (
      <ExamPlayer
        quizId={quiz.id}
        title={quiz.title_ar || quiz.title}
        durationMinutes={quiz.duration_minutes || 30}
        questions={questions}
        passingScore={quiz.passing_score || 50}
      />
    );
  }

  // Start screen
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-amber-50/30 to-white dark:from-slate-950 dark:to-slate-900 p-4" dir="rtl">
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-2xl p-10 max-w-lg w-full text-center space-y-8">
        <div className="w-20 h-20 bg-amber-50 dark:bg-amber-500/10 rounded-[2rem] flex items-center justify-center mx-auto">
          <BrainCircuit className="w-10 h-10 text-amber-500" />
        </div>
        <div className="space-y-3">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">{quiz?.title_ar || quiz?.title}</h1>
          <p className="text-slate-400 font-bold text-sm">اختبار إلكتروني — اقرأ التعليمات قبل البدء</p>
        </div>

        {/* Info cards */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "عدد الأسئلة", value: `${questions.length} سؤال` },
            { label: "المدة", value: `${quiz?.duration_minutes} دقيقة` },
            { label: "درجة النجاح", value: `${quiz?.passing_score || 50}%` },
            { label: "المحاولات", value: "محاولة واحدة فقط" },
          ].map(({ label, value }) => (
            <div key={label} className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 text-right">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
              <p className="text-sm font-black text-slate-900 dark:text-white mt-1">{value}</p>
            </div>
          ))}
        </div>

        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 rounded-2xl p-4 text-right space-y-1">
          <p className="font-black text-amber-700 dark:text-amber-400 text-sm">⚠️ تنبيه هام</p>
          <p className="text-xs font-bold text-amber-600/80 dark:text-amber-400/70 leading-relaxed">
            لا يمكنك إعادة الاختبار بعد التسليم. تأكد من اتصالك بالإنترنت ومن وجودك في مكان هادئ.
          </p>
        </div>

        <Button
          onClick={() => setStarted(true)}
          className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-black text-lg gap-3 shadow-xl shadow-amber-500/20 active:scale-95 transition-all"
        >
          <BrainCircuit className="w-5 h-5" />
          ابدأ الاختبار الآن
        </Button>
      </div>
    </div>
  );
}
