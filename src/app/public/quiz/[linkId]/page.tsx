"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { 
  BrainCircuit, Clock, CheckCircle2, AlertCircle, 
  Loader2, ChevronLeft, ChevronRight, Send, Flag, Info
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Question {
  id: string;
  prompt_ar: string;
  type: 'mcq' | 'true_false' | 'essay';
  options: string[] | null;
  correct_answer: string;
  points: number;
  image_url?: string | null;
  order_index: number;
}

interface Quiz {
  id: string;
  title: string;
  title_ar?: string;
  duration_minutes: number;
  total_points?: number;
  max_score?: number;
  passing_score: number;
}

export default function PublicQuizPage() {
  const params = useParams();
  const linkId = params.linkId as string;
  const supabase = createClient();

  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [currentIdx, setCurrentIdx] = useState(0);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const fetchQuiz = async () => {
      setLoading(true);
      const { data: quizData, error: quizError } = await supabase
        .from("quizzes")
        .select("*")
        .eq("public_link_id", linkId)
        .eq("is_public", true)
        .single();

      if (quizError || !quizData) {
        setError("هذا الاختبار غير متاح أو تم إلغاء الرابط العام.");
        setLoading(false);
        return;
      }

      setQuiz(quizData as Quiz);
      setTimeLeft((quizData.duration_minutes || 30) * 60);

      const { data: questionsData } = await supabase
        .from("questions")
        .select("*")
        .eq("quiz_id", quizData.id)
        .order("order_index", { ascending: true });

      if (questionsData) {
        const formatted = questionsData.map((q: any) => ({
          ...q,
          options: Array.isArray(q.options) ? q.options : q.options ? Object.values(q.options) : null,
        }));
        setQuestions(formatted as Question[]);
      }
      setLoading(false);
    };

    fetchQuiz();
  }, [linkId]);

  // Timer
  useEffect(() => {
    if (!started || submitted || timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [started, submitted, timeLeft]);

  const handleSubmit = useCallback(() => {
    if (submitted) return;
    setShowConfirm(false);
    let totalScore = 0;
    questions.forEach((q) => {
      if (q.type === "essay") return;
      const userAnswer = answers[q.id];
      if (userAnswer === undefined || userAnswer === null || userAnswer === "") return;

      const uStr = userAnswer.toString().trim().toLowerCase();
      const cStr = q.correct_answer?.toString().trim().toLowerCase() || "";

      // Direct match
      if (uStr === cStr) { totalScore += q.points; return; }

      // True/false normalization
      if (q.type === "true_false") {
        const norm = (v: string) => {
          if (v === "true" || v === "1" || v === "صح" || v === "صحيح" || v === "t") return "true";
          if (v === "false" || v === "0" || v === "خطأ" || v === "خطا" || v === "f") return "false";
          return v;
        };
        if (norm(uStr) === norm(cStr)) { totalScore += q.points; return; }
      }

      // MCQ: resolve both to index
      if (q.type === "mcq" && q.options && Array.isArray(q.options)) {
        const getOptText = (opt: any): string => (typeof opt === "string" ? opt : opt?.text_ar || "").trim().toLowerCase();
        const resolveIdx = (val: string): number => {
          const idx = parseInt(val);
          if (!isNaN(idx) && idx >= 0 && idx < q.options!.length) return idx;
          return q.options!.findIndex((o: any) => getOptText(o) === val);
        };
        const uIdx = resolveIdx(uStr);
        const cIdx = resolveIdx(cStr);
        if (uIdx !== -1 && cIdx !== -1 && uIdx === cIdx) { totalScore += q.points; return; }
      }
    });
    setScore(totalScore);
    setSubmitted(true);
  }, [answers, questions, submitted]);

  const toggleFlag = (id: string) => {
    const newFlagged = new Set(flagged);
    if (newFlagged.has(id)) newFlagged.delete(id);
    else newFlagged.add(id);
    setFlagged(newFlagged);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-8" dir="rtl">
        <div className="text-center space-y-6 max-w-md">
           <div className="w-20 h-20 bg-rose-50 dark:bg-rose-500/10 rounded-3xl flex items-center justify-center mx-auto">
             <AlertCircle className="w-10 h-10 text-rose-500" />
           </div>
           <h1 className="text-2xl font-black text-slate-900 dark:text-white">{error}</h1>
        </div>
      </div>
    );
  }

  // Start Screen
  if (!started) {
    const qCount = questions.length;
    const totalPts = quiz.max_score || quiz.total_points || questions.reduce((s, q) => s + q.points, 0);
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-8" dir="rtl">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-[2.5rem] p-12 border border-slate-100 dark:border-slate-800 shadow-2xl text-center space-y-8">
          <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-500/10 rounded-3xl flex items-center justify-center mx-auto">
            <BrainCircuit className="w-10 h-10 text-indigo-600" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{quiz.title_ar || quiz.title}</h1>
          
          <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-3xl space-y-4 text-sm font-bold text-slate-600 dark:text-slate-400">
             <div className="flex justify-between items-center pb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="flex items-center gap-2"><Clock className="w-4 h-4 text-indigo-500" /> وقت الاختبار</span>
                <span className="text-slate-900 dark:text-white font-black text-lg">{quiz.duration_minutes} دقيقة</span>
             </div>
             <div className="flex justify-between items-center pb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> إجمالي الدرجات</span>
                <span className="text-slate-900 dark:text-white font-black text-lg">{totalPts} درجة</span>
             </div>
             <div className="flex justify-between items-center">
                <span className="flex items-center gap-2"><Info className="w-4 h-4 text-amber-500" /> عدد الأسئلة</span>
                <span className="text-slate-900 dark:text-white font-black text-lg">{qCount} سؤال</span>
             </div>
          </div>

          <Button onClick={() => setStarted(true)} disabled={qCount === 0} className="w-full h-16 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xl shadow-lg shadow-indigo-600/20">
            {qCount > 0 ? 'ابدأ الاختبار الآن 🚀' : 'لا توجد أسئلة'}
          </Button>
        </motion.div>
      </div>
    );
  }

  // Results Screen
  if (submitted) {
    const maxScore = quiz.max_score || quiz.total_points || questions.reduce((s, q) => s + q.points, 0);
    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    const passed = percentage >= (quiz.passing_score || 50);

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-8" dir="rtl">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="max-w-lg w-full bg-white dark:bg-slate-900 rounded-[2.5rem] p-12 border border-slate-100 dark:border-slate-800 shadow-2xl text-center space-y-8">
          <div className={cn("w-32 h-32 rounded-full flex items-center justify-center mx-auto text-5xl font-black border-8", passed ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/20" : "bg-rose-50 text-rose-500 border-rose-100 dark:bg-rose-500/10 dark:border-rose-500/20")}>
            {percentage}%
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white">{passed ? "أحسنت! لقد اجتزت الاختبار ✅" : "للأسف، لم تنجح هذه المرة ❌"}</h1>
          <div className="bg-slate-50 dark:bg-slate-950 p-6 rounded-3xl">
             <p className="text-slate-500 dark:text-slate-400 font-bold mb-2">درجتك النهائية</p>
             <p className="text-2xl"><span className="text-indigo-600 font-black">{score}</span> <span className="text-slate-400 font-bold text-lg">من {maxScore}</span></p>
          </div>
          <Button onClick={() => { setSubmitted(false); setAnswers({}); setStarted(false); setCurrentIdx(0); setFlagged(new Set()); setTimeLeft(quiz.duration_minutes * 60); }} variant="outline" className="h-14 px-8 rounded-2xl font-black border-2 hover:bg-slate-50 dark:hover:bg-slate-800 text-black dark:text-white">
            إعادة المحاولة 🔁
          </Button>
        </motion.div>
      </div>
    );
  }

  const currentQ = questions[currentIdx];

  // Quiz Slider Interface
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row" dir="rtl">
      
      {/* Sidebar Navigation */}
      <aside className="w-full lg:w-80 bg-white dark:bg-slate-900 border-b lg:border-l border-slate-100 dark:border-slate-800 lg:h-screen lg:fixed lg:right-0 flex flex-col shadow-[0_0_40px_-15px_rgba(0,0,0,0.05)] z-20">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-indigo-50/50 dark:bg-indigo-500/5">
           <h2 className="font-black text-slate-900 dark:text-white text-lg truncate leading-tight tracking-tight mb-4">{quiz.title_ar || quiz.title}</h2>
           <div className={cn("flex items-center justify-center gap-3 font-black tabular-nums text-2xl p-4 rounded-2xl shadow-inner", timeLeft < 60 ? "bg-rose-100 text-rose-600 animate-pulse dark:bg-rose-500/20" : "bg-white dark:bg-black text-indigo-600")}>
             <Clock className="w-6 h-6" />
             {formatTime(timeLeft)}
           </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6">
           <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-black uppercase tracking-widest text-slate-400">خريطة الأسئلة</span>
              <span className="text-xs font-bold text-slate-500">{Object.keys(answers).length} / {questions.length} مُجاب</span>
           </div>
           <div className="grid grid-cols-5 lg:grid-cols-4 gap-3">
              {questions.map((q, idx) => {
                 const isAnswered = !!answers[q.id] && answers[q.id].trim() !== '';
                 const isCurrent = idx === currentIdx;
                 const isFlagged = flagged.has(q.id);
                 return (
                   <button 
                     key={q.id}
                     onClick={() => setCurrentIdx(idx)}
                     className={cn(
                       "relative h-12 rounded-xl text-sm font-black transition-all duration-300",
                       isCurrent ? "ring-4 ring-indigo-200 dark:ring-indigo-900 scale-110 z-10" : "hover:scale-105",
                       isAnswered 
                         ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20" 
                         : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                     )}
                   >
                     {idx + 1}
                     {isFlagged && <Flag className={cn("absolute -top-1.5 -right-1.5 w-4 h-4 fill-amber-500 text-amber-500 drop-shadow-sm")} />}
                   </button>
                 );
              })}
           </div>
        </div>

        <div className="p-6 border-t border-slate-100 dark:border-slate-800">
           <Button onClick={() => setShowConfirm(true)} className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black shadow-lg shadow-emerald-600/20 gap-2">
              تسليم الاختبار <Send className="w-5 h-5 mr-1" />
           </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 lg:pr-80 min-h-screen py-8 px-4 lg:py-12 lg:px-12 flex flex-col max-w-5xl mx-auto w-full">
         <div className="flex-1">
            <AnimatePresence mode="wait">
              <motion.div 
                key={currentIdx}
                initial={{ opacity: 0, x: -50 }} 
                animate={{ opacity: 1, x: 0 }} 
                exit={{ opacity: 0, x: 50 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 lg:p-12 border border-slate-100 dark:border-slate-800 shadow-sm"
              >
                 <div className="flex items-start justify-between mb-8 gap-4">
                    <div className="flex items-center gap-4">
                       <span className="bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 px-4 py-2 rounded-xl text-sm font-black tracking-widest uppercase">السؤال {currentIdx + 1}</span>
                       <span className="text-slate-400 font-bold text-sm bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg">{currentQ?.points} درجات</span>
                    </div>
                    <button 
                      onClick={() => toggleFlag(currentQ?.id)}
                      className={cn("h-10 px-4 rounded-xl flex items-center gap-2 text-xs font-black transition-colors border-2 cursor-pointer", flagged.has(currentQ?.id) ? "bg-amber-50 border-amber-200 text-amber-600 dark:bg-amber-500/10 dark:border-amber-500/20" : "bg-white border-slate-100 text-slate-400 hover:border-slate-200 dark:bg-slate-900 dark:border-slate-800 dark:hover:border-slate-700")}
                    >
                       <Flag className={cn("w-4 h-4", flagged.has(currentQ?.id) && "fill-current")} /> {flagged.has(currentQ?.id) ? 'إزالة العلامة' : 'مراجعة لاحقاً'}
                    </button>
                 </div>

                 <div className="space-y-8">
                    <h3 className="text-2xl lg:text-3xl font-black text-slate-900 dark:text-white leading-snug lg:leading-normal">
                      {currentQ?.prompt_ar}
                    </h3>
                    
                    {currentQ?.image_url && (
                      <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-3xl border border-slate-100 dark:border-slate-800">
                        <img src={currentQ.image_url} alt="مرفق السؤال" className="max-h-96 w-auto mx-auto rounded-2xl shadow-sm object-contain" />
                      </div>
                    )}

                    <div className="pt-4">
                      {currentQ?.type === "mcq" && currentQ.options && (
                        <div className="grid gap-4">
                          {currentQ.options.map((opt, oIdx) => {
                            const isSelected = answers[currentQ.id] === oIdx.toString();
                            return (
                              <button key={oIdx} onClick={() => setAnswers({ ...answers, [currentQ.id]: oIdx.toString() })} className={cn("w-full text-right p-6 rounded-2xl border-2 font-bold text-lg transition-all flex items-center gap-4 group", isSelected ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 shadow-sm" : "border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-200 hover:bg-slate-50 dark:hover:bg-slate-900/50")}>
                                <div className={cn("w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors", isSelected ? "border-indigo-600 bg-indigo-600" : "border-slate-300 group-hover:border-indigo-300")}>
                                   {isSelected && <motion.div initial={{scale:0}} animate={{scale:1}} className="w-2.5 h-2.5 bg-white rounded-full" />}
                                </div>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {currentQ?.type === "true_false" && currentQ.options && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                          {currentQ.options.map((opt, oIdx) => {
                            const isSelected = answers[currentQ.id] === oIdx.toString();
                            const isTrue = opt.includes("صواب") || opt.includes("صح");
                            return (
                              <button key={oIdx} onClick={() => setAnswers({ ...answers, [currentQ.id]: oIdx.toString() })} className={cn("p-8 rounded-[2rem] border-2 font-black text-2xl text-center transition-all flex flex-col items-center justify-center gap-4", isSelected ? (isTrue ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" : "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400") : "border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800")}>
                                {isTrue ? <CheckCircle2 className="w-10 h-10 mb-2" /> : <AlertCircle className="w-10 h-10 mb-2" />}
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {currentQ?.type === "essay" && (
                        <textarea 
                          value={answers[currentQ?.id] || ""} 
                          onChange={(e) => setAnswers({ ...answers, [currentQ.id]: e.target.value })} 
                          placeholder="اكتب إجابتك هنا بوضوح..." 
                          className="w-full bg-slate-50 dark:bg-slate-950 border-2 border-slate-100 dark:border-slate-800 rounded-3xl p-6 min-h-[200px] resize-none font-bold text-lg text-slate-900 dark:text-white focus:border-indigo-500 focus:bg-white focus:ring-4 ring-indigo-500/10 transition-all outline-none" 
                        />
                      )}
                    </div>
                 </div>
              </motion.div>
            </AnimatePresence>
         </div>

         {/* Navigation Bar */}
         <div className="mt-8 flex items-center justify-between">
            <Button 
               onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))} 
               disabled={currentIdx === 0}
               variant="outline"
               className="h-14 px-6 rounded-2xl font-black border-2 gap-2 text-slate-600 w-32 justify-center"
            >
               <ChevronRight className="w-5 h-5" /> السابق
            </Button>
            
            <div className="font-bold text-slate-400 text-sm hidden sm:block">
               {currentIdx + 1} من {questions.length}
            </div>

            <Button 
               onClick={() => {
                  if (currentIdx === questions.length - 1) setShowConfirm(true);
                  else setCurrentIdx(prev => Math.min(questions.length - 1, prev + 1));
               }} 
               className="h-14 px-6 rounded-2xl font-black bg-slate-900 dark:bg-white dark:text-black text-white gap-2 w-32 justify-center hover:bg-slate-800 dark:hover:bg-slate-200"
            >
               {currentIdx === questions.length - 1 ? 'إنهاء' : 'التالي'} <ChevronLeft className="w-5 h-5" />
            </Button>
         </div>
      </main>

      {/* Confirmation Modal */}
      <AnimatePresence>
         {showConfirm && (
           <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" dir="rtl">
              <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl space-y-8 text-center border border-slate-100 dark:border-slate-800">
                 <div className="w-24 h-24 bg-amber-50 dark:bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-2">
                    <AlertCircle className="w-12 h-12 text-amber-500" />
                 </div>
                 <div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-3">تأكيد تسليم الاختبار</h2>
                    <p className="text-slate-500 font-bold text-sm leading-relaxed">
                       هل أنت متأكد من رغبتك في إنهاء الاختبار وتسليمه؟ 
                       لن تتمكن من تعديل إجاباتك بعد التأكيد.
                    </p>
                 </div>
                 
                 <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl justify-center font-bold text-sm">
                    <span className="text-slate-500">أجبت على:</span>
                    <span className={cn("font-black text-lg", Object.keys(answers).length === questions.length ? "text-emerald-600" : "text-amber-600")}>
                      {Object.keys(answers).length} من {questions.length}
                    </span>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <Button onClick={() => setShowConfirm(false)} variant="outline" className="h-14 rounded-xl font-black border-2 text-slate-500 hover:bg-slate-50">رجوع للمراجعة</Button>
                    <Button onClick={handleSubmit} className="h-14 rounded-xl font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/20">تأكيد التسليم</Button>
                 </div>
              </motion.div>
           </motion.div>
         )}
      </AnimatePresence>
    </div>
  );
}
