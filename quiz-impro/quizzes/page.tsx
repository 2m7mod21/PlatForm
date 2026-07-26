"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  BrainCircuit,
  Clock,
  Save,
  X,
  ListChecks,
  FileText,
  CheckCircle2,
  Loader2,
  ChevronRight,
  Tags,
  Zap,
  ArrowLeft,
  Copy,
  Globe,
  Link2,
  ExternalLink,
  ShieldCheck,
  Users,
  Coins,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ImageUpload } from "@/components/shared/ImageUpload";
import { deleteAllQuizzesAdmin, deleteQuizAdmin } from "@/app/actions/admin";
import { invalidateGlobalQuizzesCache } from "@/app/actions/quizzes-data";

// ─── Types ──────────────────────────────────────────────────────────────────

type QuestionType = "mcq" | "true_false" | "essay";

interface Question {
  id?: string;
  quiz_id: string;
  prompt_ar: string;
  type: QuestionType;
  /** String array – always plain text */
  options: string[];
  /**
   * For MCQ   → the exact option TEXT (must match one of options[])
   * For T/F   → "true" or "false"
   * For Essay → "" (pending manual grading)
   */
  correct_answer: string;
  points: number;
  image_url?: string | null;
  order_index: number;
}

interface Quiz {
  id: string;
  title_ar: string;
  course_id: string | null;
  duration_minutes: number;
  max_score: number;
  passing_score: number;
  status: "draft" | "published";
  is_public: boolean;
  share_token?: string | null;
  grade_level?: string | null;
  show_answers?: boolean;
  created_at: string;
  is_free: boolean;
  price_egp: number;
  bundle_id: string | null;
  exam_category: string | null;
  courses?: { title: string } | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "اختيار من متعدد",
  true_false: "صواب / خطأ",
  essay: "مقالي",
};

const TYPE_COLORS: Record<QuestionType, string> = {
  mcq: "bg-indigo-50 text-indigo-600 border-indigo-100",
  true_false: "bg-emerald-50 text-emerald-600 border-emerald-100",
  essay: "bg-amber-50 text-amber-600 border-amber-100",
};

function newQuestion(quizId: string, type: QuestionType, index: number): Question {
  return {
    quiz_id: quizId,
    prompt_ar: "",
    type,
    options: type === "mcq" ? ["", "", "", ""] : [],
    correct_answer: type === "true_false" ? "true" : type === "mcq" ? "" : "",
    points: 1,
    order_index: index,
  };
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function AdminQuizzesPage() {
  const supabase = createClient();

  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [allBundles, setAllBundles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");

  // Editor state
  const [view, setView] = useState<"list" | "editor">("list");
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      const [{ data: qData, error: qErr }, { data: cData }, { data: bData }] = await Promise.all([
        supabase
          .from("quizzes")
          .select(`
            *,
            courses(title),
            quiz_attempts(id)
          `)
          .order("created_at", { ascending: false }),
        supabase.from("courses").select("*"),
        supabase.from("bundles").select("*"),
      ]);
      
      if (qErr) {
        console.error("[fetchAll] quizzes error:", qErr.message);
        toast.error("خطأ في تحميل الاختبارات: " + qErr.message);
      } else {
        const formatted = (qData || []).map((q: any) => ({
          ...q,
          attemptCount: q.quiz_attempts?.length || 0
        }));
        setQuizzes(formatted as any);
      }
      if (cData) setCourses(cData);
      if (bData) setAllBundles(bData);
    } catch (e: any) {
      console.error("[fetchAll] unexpected:", e);
    } finally {
      setLoading(false);
    }
  }

  async function fetchQuestions(quizId: string) {
    const { data } = await supabase
      .from("questions")
      .select("*")
      .eq("quiz_id", quizId)
      .order("order_index", { ascending: true });

    if (data) {
      setQuestions(
        data.map((q: any) => ({
          ...q,
          // Ensure options is always string[]
          options: Array.isArray(q.options)
            ? q.options.map((o: any) => (typeof o === "string" ? o : String(o)))
            : [],
        })),
      );
    }
  }

  async function createQuiz() {
    const { data, error } = await supabase
      .from("quizzes")
      .insert({
        title_ar: "اختبار جديد",
        duration_minutes: 30,
        max_score: 0,
        passing_score: 50,
        status: "draft",
        show_answers: false,
      })
      .select()
      .single();

    if (error) {
      toast.error("فشل الإنشاء: " + error.message);
      return;
    }
    toast.success("تم إنشاء الاختبار");
    void invalidateGlobalQuizzesCache();
    openEditor(data as Quiz);
  }

  async function openEditor(quiz: Quiz) {
    setSelectedQuiz(quiz);
    setQuestions([]);
    fetchQuestions(quiz.id);
    setView("editor");
  }


  async function saveQuiz() {
    if (!selectedQuiz) return;
    setIsSaving(true);
    try {
      // Recalculate max_score from questions
      const calculatedMax = questions.reduce((s, q) => s + (q.points || 1), 0);

      // ── Save quiz metadata ──
      const { error: coreError } = await supabase
        .from("quizzes")
        .update({
          title_ar: selectedQuiz.title_ar,
          course_id: selectedQuiz.course_id || null,
          duration_minutes: selectedQuiz.duration_minutes,
          passing_score: selectedQuiz.passing_score || 50,
          max_score: calculatedMax,
          status: selectedQuiz.status,
          grade_level: selectedQuiz.grade_level || null,
          is_free: selectedQuiz.is_free,
          price_egp: selectedQuiz.price_egp || 0,
          bundle_id: selectedQuiz.bundle_id || null,
          exam_category: selectedQuiz.exam_category || null,
          is_public: selectedQuiz.is_public ?? false,
          show_answers: selectedQuiz.show_answers ?? false,
        })
        .eq("id", selectedQuiz.id);

      if (coreError) throw coreError;


      // Save questions one by one
      for (let i = 0; i < questions.length; i++) {
        const q = { ...questions[i], order_index: i, quiz_id: selectedQuiz.id };
        // Validate MCQ correct_answer is in options
        if (q.type === "mcq") {
          const opts = q.options.filter(Boolean);
          if (opts.length < 2) throw new Error(`السؤال ${i + 1}: يحتاج إلى خيارين على الأقل`);
          if (!opts.includes(q.correct_answer)) {
            throw new Error(`السؤال ${i + 1}: الإجابة الصحيحة يجب أن تكون أحد الخيارات المكتوبة`);
          }
        }
        if (q.type === "true_false" && !["true", "false"].includes(q.correct_answer)) {
          throw new Error(`السؤال ${i + 1}: حدد الإجابة الصحيحة (صواب أو خطأ)`);
        }

        const payload = {
          prompt_ar: q.prompt_ar.trim(),
          type: q.type,
          options: q.type === "mcq" ? q.options.filter(Boolean) : null,
          correct_answer: q.correct_answer,
          points: q.points || 1,
          image_url: q.image_url || null,
          order_index: i,
          quiz_id: selectedQuiz.id,
        };

        if (q.id) {
          const { error } = await supabase.from("questions").update(payload).eq("id", q.id);
          if (error) throw error;
        } else {
          const { data: inserted, error } = await supabase
            .from("questions")
            .insert(payload)
            .select("id")
            .single();
          if (error) throw error;
          questions[i].id = inserted.id;
        }
      }

      toast.success("تم الحفظ بنجاح ✅");
      void invalidateGlobalQuizzesCache();
      fetchAll();
    } catch (e: any) {
      toast.error("خطأ: " + e.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteQuiz(id: string) {
    if (!confirm("تأكيد حذف الاختبار وجميع أسئلته نهائياً؟")) return;
    try {
      setLoading(true);
      const res = await deleteQuizAdmin(id);
      if (res.success) {
        toast.success("تم الحذف");
        void invalidateGlobalQuizzesCache();
        fetchAll();
      } else {
        toast.error(res.error || "فشل الحذف");
      }
    } catch (err) {
      toast.error("حدث خطأ ما");
    } finally {
      setLoading(false);
    }
  }

  async function removeQuestion(idx: number, id?: string) {
    if (id) {
      await supabase.from("questions").delete().eq("id", id);
    }
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateQuestion(idx: number, updates: Partial<Question>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...updates } : q)),
    );
  }

  function updateOption(qIdx: number, oIdx: number, val: string) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const opts = [...q.options];
        opts[oIdx] = val;
        return { ...q, options: opts };
      }),
    );
  }

  // ─── EDITOR VIEW ──────────────────────────────────────────────────────
  if (view === "editor" && selectedQuiz) {
    return (
      <div className="space-y-6 pb-20 rtl animate-in fade-in duration-300" dir="rtl">
        {/* Editor header */}
        <div className="flex items-center justify-between p-5 bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setView("list"); fetchAll(); }}
              className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-[var(--primary)] transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white">محرر الاختبارات</h1>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                {selectedQuiz.title_ar}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() =>
                setSelectedQuiz({
                  ...selectedQuiz,
                  status: selectedQuiz.status === "published" ? "draft" : "published",
                })
              }
              className={cn(
                "h-10 px-5 rounded-xl font-black text-sm border-2 transition-all",
                selectedQuiz.status === "published"
                  ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                  : "bg-amber-50 text-amber-600 border-amber-100",
              )}
            >
              {selectedQuiz.status === "published" ? "منشور ✅" : "مسودة ⏳"}
            </button>
            <Button
              onClick={saveQuiz}
              disabled={isSaving}
              className="h-10 px-6 rounded-xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-black shadow-lg gap-2"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              حفظ
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Questions */}
          <div className="lg:col-span-8 space-y-6">
            {/* Quiz settings */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">عنوان الاختبار</Label>
                  <Input
                    value={selectedQuiz.title_ar}
                    onChange={(e) => setSelectedQuiz({ ...selectedQuiz, title_ar: e.target.value })}
                    className="h-12 font-black text-base rounded-xl bg-slate-50 dark:bg-black border-none text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">مرتبط بدورة (اختياري)</Label>
                  <select
                    value={selectedQuiz.course_id || ""}
                    onChange={(e) => setSelectedQuiz({ ...selectedQuiz, course_id: e.target.value || null })}
                    className="w-full h-12 rounded-xl bg-slate-50 dark:bg-black border border-slate-100 dark:border-slate-800 px-4 font-black text-sm text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">— اختبار مستقل —</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">المدة (دقائق)</Label>
                  <Input
                    type="number"
                    min={5}
                    value={selectedQuiz.duration_minutes}
                    onChange={(e) => setSelectedQuiz({ ...selectedQuiz, duration_minutes: +e.target.value })}
                    className="h-12 font-black text-center rounded-xl bg-slate-50 dark:bg-black border-none text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">الصف الدراسي (اختياري)</Label>
                  <select
                    value={selectedQuiz.grade_level || ""}
                    onChange={(e) => setSelectedQuiz({ ...selectedQuiz, grade_level: e.target.value || null })}
                    className="w-full h-12 rounded-xl bg-slate-50 dark:bg-black border border-slate-100 dark:border-slate-800 px-4 font-black text-sm text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">— جميع الصفوف —</option>
                    <option value="الأول الثانوي">الصف الأول الثانوي</option>
                    <option value="الثاني الثانوي">الصف الثاني الثانوي</option>
                    <option value="الثالث الثانوي">الصف الثالث الثانوي</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">درجة النجاح (%)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={selectedQuiz.passing_score}
                    onChange={(e) => setSelectedQuiz({ ...selectedQuiz, passing_score: +e.target.value })}
                    className="h-12 font-black text-center rounded-xl bg-slate-50 dark:bg-black border-none text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">تصنيف الاختبار</Label>
                  <select
                    value={selectedQuiz.exam_category || ""}
                    onChange={(e) => setSelectedQuiz({ ...selectedQuiz, exam_category: e.target.value || null })}
                    className="w-full h-12 rounded-xl bg-slate-50 dark:bg-black border border-slate-100 dark:border-slate-800 px-4 font-black text-sm text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">— غير محدد —</option>
                    <option value="lesson">اختبار درس</option>
                    <option value="chapter">اختبار فصل</option>
                    <option value="final">اختبار شامل</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">إجمالي الدرجات</Label>
                  <div className="h-12 flex items-center justify-center font-black text-lg text-[var(--primary)] bg-[var(--primary-soft)] rounded-xl">
                    {questions.reduce((s, q) => s + (q.points || 1), 0)}
                  </div>
                </div>
              </div>
            </div>

            {/* Answers & Share Panel */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Show Answers Panel */}
              <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] dark:bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
                      <ListChecks className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-slate-900 dark:text-white text-sm">إظهار الإجابات</h3>
                      <p className="text-[10px] font-bold text-slate-400">تفعيل ظهور الإجابات الصحيحة للطالب</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedQuiz(q => q ? { ...q, show_answers: !q.show_answers } : q)}
                    className={cn(
                      "w-14 h-7 rounded-full transition-all relative flex-shrink-0",
                      selectedQuiz.show_answers ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                    )}
                  >
                    <div className={cn(
                      "absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all",
                      selectedQuiz.show_answers ? "right-0.5" : "left-0.5"
                    )} />
                  </button>
                </div>
                <p className="text-[10px] font-bold text-slate-400">
                  عند التعطيل، سيرى الطالب درجاته فقط دون معرفة الإجابات الصحيحة.
                </p>
              </div>

               {/* Free/Paid Toggle Panel - NEW */}
               <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 flex items-center justify-center">
                        <Coins className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-black text-slate-900 dark:text-white text-sm">وضع الاختبار</h3>
                        <p className="text-[10px] font-bold text-slate-400">حدد ما إذا كان الاختبار مجانياً أم مدفوعاً</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedQuiz(q => q ? { ...q, is_free: !q.is_free } : q)}
                      className={cn(
                        "w-14 h-7 rounded-full transition-all relative flex-shrink-0",
                        selectedQuiz.is_free ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all",
                        selectedQuiz.is_free ? "right-0.5" : "left-0.5"
                      )} />
                    </button>
                  </div>
                  
                  <AnimatePresence>
                    {!selectedQuiz.is_free && (
                      <motion.div 
                        key="price-input"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-4 pt-2">
                          <div className="space-y-1.5">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-amber-600">سعر الاختبار (ج.م)</Label>
                            <div className="relative">
                              <Input
                                type="number"
                                min={0}
                                value={selectedQuiz.price_egp}
                                onChange={(e) => setSelectedQuiz({ ...selectedQuiz, price_egp: +e.target.value })}
                                className="h-12 font-black text-lg p-4 rounded-xl bg-white dark:bg-black border-amber-200 focus:border-amber-500 text-slate-900 dark:text-white"
                              />
                              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">جنية مصري</span>
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-4 border-t border-amber-100 dark:border-amber-500/10">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-500">متاح مجاناً لمشتركي باقة:</Label>
                            <select
                              value={selectedQuiz.bundle_id || ""}
                              onChange={(e) => setSelectedQuiz({ ...selectedQuiz, bundle_id: e.target.value || null })}
                              className="w-full h-10 rounded-xl bg-white dark:bg-black border border-slate-100 dark:border-slate-800 px-3 font-black text-xs text-slate-900 dark:text-white outline-none"
                            >
                              <option value="">— لا يوجد باقة —</option>
                              {allBundles.map((b) => (
                                <option key={b.id} value={b.id}>{b.title_ar}</option>
                              ))}
                            </select>
                            <p className="text-[9px] text-slate-400 font-bold">بإمكانك جعل الاختبار "مدفوعاً" للعامة، ولكن "مجاناً" لطلاب باقة معينة.</p>
                          </div>

                          <div className="bg-slate-50 dark:bg-black/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                             <div className="flex items-center justify-between">
                                <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">كود تفعيل سريع</Label>
                             </div>
                             <Button 
                               onClick={async () => {
                                 try {
                                   const { bulkGenerateCodesAction } = await import("@/app/actions/purchase");
                                   const res = await bulkGenerateCodesAction({
                                     type: 'quiz_unlock',
                                     count: 1,
                                     quizId: selectedQuiz.id,
                                     isSingleUse: true
                                   }) as any;
                                   
                                   if (res.success && res.firstCode) {
                                     toast.success(`تم إنشاء كود التفعيل: ${res.firstCode}`, {
                                       duration: 10000,
                                       action: {
                                         label: "نسخ الكود",
                                         onClick: () => {
                                           navigator.clipboard.writeText(res.firstCode || "");
                                           toast.success("تم النسخ ✅");
                                         }
                                       }
                                     });
                                   } else {
                                     toast.success("تم إنشاء كود تفعيل جديد بنجاح ✅");
                                   }
                                 } catch (err: any) {
                                   toast.error(err.message);
                                 }
                               }}
                               variant="outline" 
                               className="w-full h-10 rounded-xl border-dashed border-2 text-[11px] font-black gap-2"
                             >
                               <Plus className="w-4 h-4" /> إنشاء كود تفعيل لهذا الاختبار
                             </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
               </div>

              {/* Share / Public link panel */}
              <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--primary-soft)] dark:bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center">
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 dark:text-white text-sm">رابط خارجي</h3>
                    <p className="text-[10px] font-bold text-slate-400">يتيح الوصول للاختبار من خارج المنصة</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedQuiz(q => q ? { ...q, is_public: !q.is_public } : q)}
                  className={cn(
                    "w-14 h-7 rounded-full transition-all relative flex-shrink-0",
                    selectedQuiz.is_public ? "bg-[var(--primary)]" : "bg-slate-200 dark:bg-slate-700"
                  )}
                >
                  <div className={cn(
                    "absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all",
                    selectedQuiz.is_public ? "right-0.5" : "left-0.5"
                  )} />
                </button>
              </div>

              {selectedQuiz.is_public && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-100 dark:border-slate-700">
                    <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="flex-1 text-xs font-bold text-slate-500 truncate" dir="ltr">
                      {typeof window !== "undefined" ? `${window.location.origin}/quiz/${selectedQuiz.id}` : `/quiz/${selectedQuiz.id}`}
                    </span>
                    <button
                      onClick={() => {
                        const url = `${window.location.origin}/quiz/${selectedQuiz.id}`;
                        navigator.clipboard.writeText(url);
                        toast.success("تم نسخ الرابط ✅");
                      }}
                      className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href={`/quiz/${selectedQuiz.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-8 h-8 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  {selectedQuiz.status !== "published" ? (
                    <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-xl p-3">
                      <p className="text-[11px] font-black text-rose-600 flex items-center gap-2">
                        <span>⚠️</span>
                        الاختبار "مسودة" الآن
                      </p>
                      <p className="text-[10px] font-bold text-rose-500/80 mt-1 leading-relaxed">
                        قم بتغيير حالة الاختبار من الأعلى إلى <strong>«منشور ✅»</strong> حتى يظهر الرابط الخارجي للطلاب، وحتى يظهر في قائمة الإضافة داخل المناهج الدراسية.
                      </p>
                    </div>
                  ) : (
                    <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      يجب تسجيل الدخول للوصول — محاولة واحدة فقط
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

            {/* Questions list */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-[var(--primary)]" />
                  الأسئلة ({questions.length})
                </h2>
                <div className="flex gap-2">
                  {(["mcq", "true_false", "essay"] as QuestionType[]).map((t) => (
                    <button
                      key={t}
                      onClick={() =>
                        setQuestions((prev) => [...prev, newQuestion(selectedQuiz.id, t, prev.length)])
                      }
                      className={cn("h-9 px-4 rounded-xl text-[11px] font-black border flex items-center gap-1.5 transition-all hover:scale-105", TYPE_COLORS[t])}
                    >
                      <Plus className="w-3 h-3" />
                      {TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <AnimatePresence>
                {questions.map((q, idx) => (
                  <motion.div
                    key={`q-${idx}`}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm p-6 space-y-5"
                  >
                    {/* Question header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center font-black text-sm">
                          {idx + 1}
                        </div>
                        <span className={cn("px-2.5 py-1 rounded-lg text-[9px] font-black uppercase border", TYPE_COLORS[q.type])}>
                          {TYPE_LABELS[q.type]}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          <Label className="text-[9px] font-black text-slate-400 uppercase">درجة</Label>
                          <input
                            type="number"
                            min={1}
                            value={q.points}
                            onChange={(e) => updateQuestion(idx, { points: +e.target.value })}
                            className="w-14 h-9 rounded-lg bg-slate-50 dark:bg-black border border-slate-100 dark:border-slate-800 text-center font-black text-sm text-slate-900 dark:text-white"
                          />
                        </div>
                        <button
                          onClick={() => removeQuestion(idx, q.id)}
                          className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-rose-500 hover:bg-rose-600 hover:text-white transition-all flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Question text */}
                    <div className="flex gap-4 items-start">
                      <textarea
                        value={q.prompt_ar}
                        onChange={(e) => updateQuestion(idx, { prompt_ar: e.target.value })}
                        placeholder="اكتب نص السؤال..."
                        rows={3}
                        className="flex-1 bg-slate-50 dark:bg-black border border-slate-100 dark:border-slate-800 rounded-xl p-4 font-bold text-sm focus:ring-2 focus:ring-[var(--primary)]/10 focus:border-[var(--primary)] outline-none resize-none text-slate-900 dark:text-white"
                      />
                      <div className="w-24 shrink-0">
                        <ImageUpload
                          bucket="quizzes"
                          defaultValue={q.image_url || undefined}
                          onUploadComplete={(url) => updateQuestion(idx, { image_url: url })}
                        />
                      </div>
                    </div>

                    {/* MCQ options */}
                    {q.type === "mcq" && (
                      <div className="space-y-3">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          الخيارات — انقر على الدائرة لتحديد الإجابة الصحيحة
                        </p>
                        <div className="grid md:grid-cols-2 gap-3">
                          {q.options.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className={cn(
                                "flex items-center gap-3 p-3 rounded-xl border-2 transition-all",
                                q.correct_answer === opt && opt !== ""
                                  ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-500/5"
                                  : "border-slate-100 dark:border-slate-800",
                              )}
                            >
                              {/* Correct marker */}
                              <button
                                onClick={() => {
                                  if (opt.trim()) {
                                    updateQuestion(idx, { correct_answer: opt });
                                  } else {
                                    toast.warning("اكتب نص الخيار أولاً ثم حدده");
                                  }
                                }}
                                className={cn(
                                  "w-7 h-7 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all",
                                  q.correct_answer === opt && opt !== ""
                                    ? "bg-emerald-500 border-emerald-500 text-white"
                                    : "border-slate-200 dark:border-slate-700",
                                )}
                              >
                                {q.correct_answer === opt && opt !== "" && (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <input
                                value={opt}
                                onChange={(e) => {
                                  // If this was the selected correct answer, update it too
                                  const wasCorrect = q.correct_answer === opt;
                                  updateOption(idx, oIdx, e.target.value);
                                  if (wasCorrect) {
                                    updateQuestion(idx, { correct_answer: e.target.value });
                                  }
                                }}
                                placeholder={`الخيار ${oIdx + 1}`}
                                className="flex-1 bg-transparent border-none font-bold text-sm text-slate-900 dark:text-white focus:outline-none"
                              />
                              <span className="text-[10px] font-black text-slate-300 flex-shrink-0">
                                {String.fromCharCode(0x0041 + oIdx)}
                              </span>
                            </div>
                          ))}
                        </div>
                        {/* Add/remove option */}
                        <div className="flex gap-2">
                          {q.options.length < 6 && (
                            <button
                              onClick={() => updateQuestion(idx, { options: [...q.options, ""] })}
                              className="text-[10px] font-black text-[var(--primary)] flex items-center gap-1 hover:underline"
                            >
                              <Plus className="w-3 h-3" /> إضافة خيار
                            </button>
                          )}
                          {q.options.length > 2 && (
                            <button
                              onClick={() => {
                                const opts = q.options.slice(0, -1);
                                updateQuestion(idx, { options: opts, correct_answer: q.correct_answer === q.options[q.options.length - 1] ? "" : q.correct_answer });
                              }}
                              className="text-[10px] font-black text-rose-500 flex items-center gap-1 hover:underline"
                            >
                              <X className="w-3 h-3" /> حذف خيار
                            </button>
                          )}
                        </div>
                        {!q.correct_answer && (
                          <p className="text-[10px] font-black text-amber-600 dark:text-amber-400">
                            ⚠ لم تحدد الإجابة الصحيحة بعد
                          </p>
                        )}
                      </div>
                    )}

                    {/* True/False */}
                    {q.type === "true_false" && (
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { val: "true", label: "صواب ✅" },
                          { val: "false", label: "خطأ ❌" },
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            onClick={() => updateQuestion(idx, { correct_answer: opt.val })}
                            className={cn(
                              "py-4 rounded-2xl border-2 font-black text-base transition-all",
                              q.correct_answer === opt.val
                                ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700"
                                : "border-slate-100 dark:border-slate-800 text-slate-500 hover:border-slate-200",
                            )}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Essay */}
                    {q.type === "essay" && (
                      <div className="bg-amber-50 dark:bg-amber-500/5 border border-amber-100 dark:border-amber-500/20 rounded-2xl p-4 text-sm font-bold text-amber-700 dark:text-amber-400">
                        💡 الأسئلة المقالية تُصحَّح يدوياً من صفحة التصحيح.
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {questions.length === 0 && (
                <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-[2rem] border-2 border-dashed border-slate-100 dark:border-slate-800">
                  <ListChecks className="w-12 h-12 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
                  <p className="text-slate-400 font-bold">ابدأ بإضافة أسئلة من الأزرار أعلاه</p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Sticky info */}
          <div className="lg:col-span-4">
            <div className="sticky top-6 space-y-4">
              <div className="bg-slate-900 rounded-[2rem] p-6 text-white space-y-4 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-28 h-28 bg-[var(--primary)]/20 blur-3xl -mr-12 -mt-12 rounded-full" />
                <div className="relative z-10">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center mb-3">
                    <Zap className="w-5 h-5 text-[var(--primary)]" />
                  </div>
                  <h3 className="font-black text-lg">نشر الاختبار</h3>
                  <p className="text-slate-400 text-xs font-bold leading-relaxed mt-1">
                    تأكد من مراجعة جميع الأسئلة والإجابات الصحيحة قبل النشر.
                  </p>
                  <Button
                    onClick={saveQuiz}
                    disabled={isSaving}
                    className="w-full h-12 mt-4 bg-white text-slate-900 hover:bg-slate-100 rounded-xl font-black"
                  >
                    {isSaving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      "حفظ ونشر 🚀"
                    )}
                  </Button>
                </div>
              </div>

              {/* Summary */}
              <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-5 border border-slate-100 dark:border-slate-800 space-y-3">
                <h4 className="font-black text-sm text-slate-900 dark:text-white">ملخص الاختبار</h4>
                {[
                  { l: "إجمالي الأسئلة", v: questions.length },
                  { l: "اختيارات", v: questions.filter((q) => q.type === "mcq").length },
                  { l: "صواب/خطأ", v: questions.filter((q) => q.type === "true_false").length },
                  { l: "مقالي", v: questions.filter((q) => q.type === "essay").length },
                  { l: "إجمالي الدرجات", v: questions.reduce((s, q) => s + (q.points || 1), 0) },
                ].map((r) => (
                  <div key={r.l} className="flex justify-between text-sm">
                    <span className="text-slate-400 font-bold">{r.l}</span>
                    <span className="font-black text-slate-900 dark:text-white">{r.v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── LIST VIEW ────────────────────────────────────────────────────────
  const filtered = quizzes.filter((q) => {
    const matchesSearch = (q.title_ar || "").toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === "all" || q.exam_category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-5 pb-20 rtl" dir="rtl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
        <div className="relative flex-1 group w-full">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors" />
          <input
            type="text"
            placeholder="ابحث عن اختبار..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-12 pr-11 pl-4 rounded-2xl bg-slate-50 dark:bg-black font-black text-sm text-slate-900 dark:text-white border border-slate-100 dark:border-slate-800 outline-none focus:border-[var(--primary)]"
          />
        </div>
        
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="h-12 px-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 font-black text-xs outline-none focus:border-[var(--primary)]"
        >
          <option value="all">الكل</option>
          <option value="lesson">اختبار درس</option>
          <option value="chapter">اختبار فصل</option>
          <option value="final">اختبار شامل</option>
        </select>

        <div className="flex items-center gap-3">
          <div className="h-12 px-5 bg-[var(--primary-soft)] rounded-2xl flex flex-col justify-center border border-[var(--primary)]/10">
            <p className="text-[9px] font-black text-[var(--primary)] uppercase tracking-widest">إجمالي</p>
            <p className="font-black text-[var(--primary)] tabular-nums">{quizzes.length}</p>
          </div>
          <div className="flex items-center gap-3">
            {quizzes.length > 0 && (
              <button
                onClick={async () => {
                  if (confirm("⚠️ هل أنت متأكد من مسح جميع الاختبارات نهائياً؟ لا يمكن التراجع عن هذا الإجراء!")) {
                    try {
                      setLoading(true);
                      const res = await deleteAllQuizzesAdmin();
                      if (res.success) {
                        toast.success("تم مسح جميع الاختبارات بنجاح");
                        fetchAll();
                      } else {
                        toast.error(res.error || "فشل مسح الاختبارات");
                      }
                    } catch (err) {
                      toast.error("حدث خطأ ما");
                    } finally {
                      setLoading(false);
                    }
                  }
                }}
                className="h-12 px-6 bg-rose-50 dark:bg-rose-500/10 text-rose-600 rounded-2xl font-black flex items-center gap-2 transition-all active:scale-95 border border-rose-100 dark:border-rose-500/20"
              >
                مسح الكل <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={createQuiz}
              className="h-12 px-6 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-2xl font-black flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-[var(--primary)]/20"
            >
              إنشاء اختبار <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Table header */}
      <div className="hidden lg:grid grid-cols-12 gap-4 px-6 py-3 bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-slate-100 dark:border-slate-800">
        {["بيانات الاختبار", "الدرجة / الوقت", "الحالة", "التاريخ", "إجراءات"].map((h, i) => (
          <div
            key={h}
            className={cn(
              "text-[10px] font-black text-slate-400 uppercase tracking-widest",
              i === 0 ? "col-span-4" : i === 4 ? "col-span-2 text-center" : "col-span-2 text-center",
            )}
          >
            {h}
          </div>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-16 flex flex-col items-center gap-4 border border-slate-100 dark:border-slate-800">
          <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
          <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">جاري التحميل...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-24 text-center border-4 border-dashed border-slate-100 dark:border-slate-800">
          <BrainCircuit className="w-14 h-14 text-slate-200 mx-auto mb-4" />
          <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">
            {quizzes.length === 0 ? "لا توجد اختبارات بعد" : "لا توجد نتائج مطابقة"}
          </p>
        </div>
      ) : (
        <AnimatePresence>
          {filtered.map((quiz) => (
            <motion.div
              key={quiz.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="group bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-lg transition-all p-4"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                {/* Title col */}
                <div className="lg:col-span-4 flex items-center gap-4">
                  <div className="w-12 h-12 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center justify-center flex-shrink-0">
                    <BrainCircuit className="w-6 h-6 text-slate-300 group-hover:text-[var(--primary)] transition-colors" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 dark:text-white flex items-center gap-2">
                      {quiz.title_ar}
                      {(quiz as any).attemptCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-lg text-[9px] font-black border border-blue-100 dark:border-blue-500/20">
                          <Users className="w-3 h-3" />
                          {(quiz as any).attemptCount}
                        </span>
                      )}
                    </h4>
                    <p className="text-[10px] font-bold text-slate-400 mt-0.5">
                      {quiz.courses?.title || "اختبار مستقل"}
                    </p>
                  </div>
                </div>

                {/* Score / time */}
                <div className="lg:col-span-2 flex items-center justify-center gap-3 bg-slate-50 dark:bg-slate-800 py-2 px-3 rounded-xl border border-slate-100 dark:border-slate-700">
                  <div className="text-center">
                    <p className="text-[9px] font-black text-slate-400">درجة</p>
                    <p className="font-black text-[var(--primary)] tabular-nums">{quiz.max_score}</p>
                  </div>
                  <div className="w-px h-4 bg-slate-200 dark:bg-slate-700" />
                  <div className="text-center">
                    <p className="text-[9px] font-black text-slate-400">وقت</p>
                    <p className="font-black text-slate-900 dark:text-white tabular-nums">{quiz.duration_minutes}m</p>
                  </div>
                </div>

                {/* Status */}
                <div className="lg:col-span-2 flex justify-center">
                  <span
                    className={cn(
                      "px-3 py-1.5 rounded-xl font-black text-[10px] uppercase tracking-widest border",
                      quiz.status === "published"
                        ? "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/20"
                        : "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-500/10 dark:border-amber-500/20",
                    )}
                  >
                    {quiz.status === "published" ? "منشور ✅" : "مسودة ⏳"}
                  </span>
                </div>

                {/* Date */}
                <div className="lg:col-span-2 flex justify-center text-[10px] font-bold text-slate-400">
                  {new Date(quiz.created_at).toLocaleDateString("ar-EG")}
                </div>

                {/* Actions */}
                <div className="lg:col-span-2 flex items-center justify-center gap-2">
                  <Link
                    href={`/admin/quizzes/${quiz.id}/attempts`}
                    className="h-9 px-3 bg-amber-50 dark:bg-amber-500/10 text-amber-600 rounded-xl flex items-center gap-1.5 hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-all font-black text-[11px]"
                    title="مشاهدة النتائج"
                  >
                    <Users className="w-4 h-4" />
                    النتائج
                  </Link>
                  <button
                    onClick={() => openEditor(quiz)}
                    className="w-9 h-9 bg-slate-900 dark:bg-[var(--primary)] text-white rounded-xl flex items-center justify-center hover:scale-110 transition-all"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteQuiz(quiz.id)}
                    className="w-9 h-9 bg-rose-50 dark:bg-rose-500/10 text-rose-500 rounded-xl flex items-center justify-center hover:bg-rose-600 hover:text-white transition-all"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      )}
    </div>
  );
}
