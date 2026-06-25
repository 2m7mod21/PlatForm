"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Award, 
  FileText, 
  ArrowRight, 
  Clock, 
  Loader2 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

/**
 * Safely get display text from a value (index, text, or boolean).
 */
function getDisplayText(val: any, question: any): string {
   if (val === undefined || val === null || val === "") return "لم يتم الحل";
   const sVal = val.toString().trim();
   
   if (question.type === 'true_false') {
      const lower = sVal.toLowerCase();
      if (lower === 'true' || lower === '1' || lower === 'صح' || lower === 'صحيح' || lower === 't') return 'صح';
      if (lower === 'false' || lower === '0' || lower === 'خطأ' || lower === 'خطا' || lower === 'f') return 'خطأ';
      return sVal;
   }

   if (!question.options || !Array.isArray(question.options)) return sVal;
   
   const idx = parseInt(sVal);
   if (!isNaN(idx) && idx >= 0 && idx < question.options.length) {
      const opt = question.options[idx];
      return typeof opt === 'string' ? opt : (opt?.text_ar || sVal);
   }

   const found = question.options.find((opt: any) => 
      (typeof opt === 'object' && (opt.id === sVal || opt.text_ar === sVal)) ||
      (typeof opt === 'string' && opt === sVal)
   );
   if (found) return typeof found === 'string' ? found : found.text_ar;
   
   return sVal;
}

/**
 * Smart comparison that resolves both values to canonical form.
 */
function isAnswerCorrect(studentAns: any, correctAns: any, question: any): boolean | null {
   if (question.type === 'essay') return null;
   if (studentAns === undefined || studentAns === null || studentAns === "") return false;
   if (correctAns === undefined || correctAns === null || correctAns === "") return false;
   
   const sStr = studentAns.toString().trim().toLowerCase();
   const cStr = correctAns.toString().trim().toLowerCase();
   
   if (sStr === cStr) return true;
   
   if (question.type === 'true_false') {
      const normalize = (v: string) => {
         if (v === 'true' || v === '1' || v === 'صح' || v === 'صحيح' || v === 't') return 'true';
         if (v === 'false' || v === '0' || v === 'خطأ' || v === 'خطا' || v === 'f') return 'false';
         return v;
      };
      return normalize(sStr) === normalize(cStr);
   }
   
   if (question.type === 'mcq' && question.options && Array.isArray(question.options)) {
      const getOptText = (opt: any): string => {
         if (typeof opt === 'string') return opt.trim().toLowerCase();
         if (opt && typeof opt === 'object' && opt.text_ar) return opt.text_ar.toString().trim().toLowerCase();
         return '';
      };
      
      const resolveToIndex = (val: string): number => {
         const idx = parseInt(val);
         if (!isNaN(idx) && idx >= 0 && idx < question.options.length) return idx;
         return question.options.findIndex((opt: any) => getOptText(opt) === val);
      };
      
      const sIdx = resolveToIndex(sStr);
      const cIdx = resolveToIndex(cStr);
      
      if (sIdx !== -1 && cIdx !== -1) return sIdx === cIdx;
   }
   
   return false;
}

export default function CourseQuizResultsPage() {
   const params = useParams();
   const searchParams = useSearchParams();
   const router = useRouter();
   const { profile } = useAuth();
   const supabase = createClient();

   const quizId = (params.quizId as string) || searchParams.get('quizId');
   const courseId = params.id as string;

   const [loading, setLoading] = useState(true);
   const [result, setResult] = useState<any>(null);
   const [quiz, setQuiz] = useState<any>(null);

   useEffect(() => {
      async function fetchResults() {
         if (!profile || !quizId) return;

         try {
            setLoading(true);

            // 1. Fetch Quiz Info
            const { data: quizData } = await supabase
               .from('quizzes')
               .select('title, total_points, max_score')
               .eq('id', quizId)
               .single();
            setQuiz(quizData);

            // 2. Fetch Latest Attempt
            const { data: attemptData, error: attemptError } = await supabase
               .from('quiz_attempts')
               .select('*')
               .eq('quiz_id', quizId)
               .eq('student_id', profile.id)
               .order('submitted_at', { ascending: false })
               .limit(1)
               .maybeSingle();

            if (attemptError) throw attemptError;

            if (!attemptData) {
               setResult(null);
               return;
            }

            // 3. Fetch Questions
            const { data: questionsData } = await supabase
               .from('questions')
               .select('*')
               .eq('quiz_id', quizId)
               .order('order_index', { ascending: true });

            // 4. Use server-graded results if available
            const serverResults = attemptData.question_results;
            
            const mappedAnswers = (questionsData || []).map((q: any) => {
               const studentAnswer = attemptData.answers?.[q.id];
               
               // PREFER server-side graded results
               if (serverResults && serverResults[q.id]) {
                  const sr = serverResults[q.id];
                  return {
                     prompt: q.prompt_ar,
                     type: q.type,
                     student_answer: sr.student_answer_text || getDisplayText(studentAnswer, q),
                     correct_answer: sr.correct_answer_text || getDisplayText(q.correct_answer, q),
                     is_correct: sr.is_correct,
                     points: sr.earned_points || 0,
                     max_points: q.points
                  };
               }
               
               // FALLBACK: client-side grading
               const studentAnswerText = getDisplayText(studentAnswer, q);
               const correctAnswerText = getDisplayText(q.correct_answer, q);
               const correct = isAnswerCorrect(studentAnswer, q.correct_answer, q);
               
               return {
                  prompt: q.prompt_ar,
                  type: q.type,
                  student_answer: studentAnswerText,
                  correct_answer: correctAnswerText,
                  is_correct: correct,
                  points: correct ? q.points : 0,
                  max_points: q.points
               };
            });

            const maxScore = quizData?.max_score || quizData?.total_points || questionsData?.reduce((acc: number, q: any) => acc + (q.points || 0), 0) || 100;

            setResult({
               total_score: attemptData.total_score || 0,
               max_score: maxScore,
               percentage: Math.round(((attemptData.total_score || 0) / maxScore) * 100),
               status: attemptData.status,
               submitted_at: attemptData.submitted_at,
               answers: mappedAnswers
            });

         } catch (err) {
            console.error("Error fetching results:", err);
         } finally {
            setLoading(false);
         }
      }

      fetchResults();
   }, [quizId, profile]);

   if (loading) {
      return (
         <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-slate-950 p-20 gap-4">
            <Loader2 className="w-10 h-10 animate-spin text-[#0D975F]" />
            <p className="text-slate-400 font-bold">جاري تحميل نتائجك...</p>
         </div>
      );
   }

   if (!result) {
      return (
         <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-slate-950 p-20 text-center space-y-6">
            <AlertCircle className="w-16 h-16 text-slate-300" />
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">لم يتم العثور على محاولات</h2>
            <Button onClick={() => router.back()} className="rounded-2xl h-14 px-8 bg-[#0D975F]">العودة للمحاضرة</Button>
         </div>
      );
   }

   return (
      <div className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 p-6 md:p-12 pb-20 rtl" dir="rtl">
         <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-300">
            
            <div className="flex items-center justify-between">
               <Button variant="ghost" onClick={() => router.back()} className="gap-2 font-bold text-slate-500 hover:text-[#0D975F]">
                  <ArrowRight className="w-4 h-4 translate-x-1" />
                  العودة للدرس
               </Button>
               <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">تاريخ الاختبار: {new Date(result.submitted_at).toLocaleDateString('ar-EG')}</span>
            </div>

            {/* Summary Card */}
            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 md:p-12 shadow-sm border border-slate-200 dark:border-slate-800 text-center relative overflow-hidden">
               <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-emerald-500 via-indigo-500 to-[#0D975F]"></div>
               
               <div className="mx-auto w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-inner border border-slate-100 dark:border-slate-800">
                  <Award className={`w-12 h-12 ${result.percentage >= 50 ? 'text-amber-500' : 'text-slate-400'}`} />
               </div>

               <h1 className="text-3xl font-black text-slate-900 dark:text-white mb-2">{quiz?.title}</h1>
               
               <div className="flex flex-wrap justify-center gap-6 mt-8">
                  <div className="bg-slate-50 dark:bg-slate-800/50 px-8 py-5 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-[160px]">
                     <p className="text-slate-500 dark:text-slate-400 font-semibold mb-1">الدرجة</p>
                     <p className="text-4xl font-black text-slate-900 dark:text-white">
                        <span className={result.percentage >= 50 ? "text-emerald-600" : "text-rose-600"}>
                           {result.total_score}
                        </span>
                        <span className="text-xl text-slate-400">/{result.max_score}</span>
                     </p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/50 px-8 py-5 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-[160px]">
                     <p className="text-slate-500 dark:text-slate-400 font-semibold mb-1">النسبة المئوية</p>
                     <p className="text-4xl font-black text-slate-900 dark:text-white">{result.percentage}%</p>
                  </div>
               </div>
            </div>

            {/* Detailed Answers */}
            <div className="space-y-6">
               <div className="flex items-center gap-3 justify-end">
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">مراجعة الإجابات</h2>
                  <div className="w-2 h-8 bg-[#0D975F] rounded-full"></div>
               </div>
               
               <div className="space-y-4">
                  {result.answers.map((ans: any, idx: number) => (
                     <div key={idx} className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
                        <div className="flex justify-between gap-4 flex-row-reverse text-right">
                           <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2 flex-row-reverse">
                                 <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-black text-xs text-slate-500">{idx + 1}</span>
                              </div>
                              <h3 className="font-black text-xl text-slate-900 dark:text-white leading-tight">
                                 {ans.prompt}
                              </h3>
                           </div>
                           <div className="shrink-0 pt-1">
                              {ans.is_correct === true && <CheckCircle2 className="w-8 h-8 text-emerald-500" />}
                              {ans.is_correct === false && <XCircle className="w-8 h-8 text-rose-500" />}
                              {ans.is_correct === null && <Clock className="w-8 h-8 text-amber-500" />}
                           </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-6 pt-6 border-t border-slate-50 dark:border-slate-800 flex-row-reverse">
                           <div className="space-y-2 text-right">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">إجابتك</span>
                              <div className={cn(
                                 "p-4 rounded-xl font-bold text-sm border",
                                 ans.is_correct === true ? 'bg-emerald-50 text-emerald-800 border-emerald-100 dark:bg-emerald-900/10' :
                                 ans.is_correct === false ? 'bg-rose-50 text-rose-800 border-rose-100 dark:bg-rose-900/10' :
                                 'bg-amber-50 text-amber-800 border-amber-100 dark:bg-amber-900/10'
                              )}>
                                 {ans.student_answer}
                              </div>
                           </div>
                           <div className="space-y-2 text-right">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">الإجابة الصحيحة</span>
                              <div className="p-4 rounded-xl font-bold text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                                 {ans.type !== 'essay' ? ans.correct_answer : 'بانتظار تصحيح المعلم'}
                              </div>
                           </div>
                        </div>
                     </div>
                  ))}
               </div>
            </div>
         </div>
      </div>
   );
}
