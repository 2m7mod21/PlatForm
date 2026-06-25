"use client";

import * as React from "react";
import { 
  Plus, 
  ChevronRight, 
  Trash2, 
  Video, 
  FileText, 
  Trophy, 
  GripVertical,
  Settings2,
  ChevronUp,
  ChevronDown,
  Eye,
  PlusCircle,
  Maximize2,
  Minimize2,
  CheckCircle2,
  ListChecks,
  AlertCircle,
  Layout,
  BrainCircuit,
  ShieldCheck,
  Lock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { revalidateCoursesAction } from "@/app/actions/cache";

type ContentType = "video" | "pdf" | "quiz";

interface ContentForm {
  title: string;
  content_type: ContentType;
  video_url: string;
  pdf_url: string;
  video_duration_seconds: number;
  is_mandatory: boolean;
  is_free_preview: boolean;
  quiz_id: string;
  view_limit_enabled: boolean;
  max_views: number | null;
}

export default function CurriculumAdminPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.id as string;
  const supabase = createClient();

  const [viewMode, setViewMode] = React.useState<"compact" | "relaxed">("compact");

  const [course, setCourse] = React.useState<any>(null);
  const [lessons, setLessons] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [availableQuizzes, setAvailableQuizzes] = React.useState<any[]>([]);
  
  const [expandedLessons, setExpandedLessons] = React.useState<Record<string, boolean>>({});
  
  const [isLessonDialogOpen, setIsLessonDialogOpen] = React.useState(false);
  const [isEditLessonDialogOpen, setIsEditLessonDialogOpen] = React.useState(false);
  const [isContentDialogOpen, setIsContentDialogOpen] = React.useState(false);
  const [isEditContentDialogOpen, setIsEditContentDialogOpen] = React.useState(false);
  const [activeLesson, setActiveLesson] = React.useState<any>(null);
  const [activeContentItem, setActiveContentItem] = React.useState<any>(null);
  
  const [lessonTitle, setLessonTitle] = React.useState("");
  const [lessonPdfUrl, setLessonPdfUrl] = React.useState("");
  const [editLessonForm, setEditLessonForm] = React.useState({ title: "", resources_pdf_url: "" });

  const [contentForm, setContentForm] = React.useState<ContentForm>({
    title: "",
    content_type: "video",
    video_url: "",
    pdf_url: "",
    video_duration_seconds: 0,
    is_mandatory: false,
    is_free_preview: false,
    quiz_id: "",
    view_limit_enabled: false,
    max_views: null,
  });

  const [editContentForm, setEditContentForm] = React.useState<ContentForm>({
    title: "",
    content_type: "video",
    video_url: "",
    pdf_url: "",
    video_duration_seconds: 0,
    is_mandatory: false,
    is_free_preview: false,
    quiz_id: "",
    view_limit_enabled: false,
    max_views: null,
  });

  const toggleLesson = (id: string) => {
    setExpandedLessons((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const fetchData = React.useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const [{ data: cData }, { data: lData }, { data: qData }] = await Promise.all([
      supabase.from("courses").select("*").eq("id", courseId).single(),
      supabase.from("lessons").select(`*, lesson_contents (*)`).eq("course_id", courseId).order("order_index"),
      supabase.from("quizzes").select("id, title_ar, title, duration_minutes, passing_score").eq("status", "published").order("created_at", { ascending: false }),
    ]);
    setCourse(cData);
    setAvailableQuizzes(qData || []);

    const sortedLessons = (lData || []).map((l: any) => ({
      ...l,
      content_items: (l.lesson_contents || []).sort(
        (a: any, b: any) => a.order_index - b.order_index
      ),
    }));

    setLessons(sortedLessons);
    if (sortedLessons.length > 0 && Object.keys(expandedLessons).length === 0) {
      setExpandedLessons({ [sortedLessons[0].id]: true });
    }
    setLoading(false);
  }, [courseId, supabase]);



  React.useEffect(() => {
    if (courseId) fetchData();
  }, [fetchData, courseId]);

  const handleAddLesson = async () => {
    if (!lessonTitle) return;
    const { error } = await supabase.from("lessons").insert([
      {
        course_id: courseId,
        title: lessonTitle,
        resources_pdf_url: lessonPdfUrl || null,
        order_index: lessons.length,
      },
    ]);

    if (error) toast.error(`خطأ: ${error.message}`);
    else {
      toast.success("تمت إضافة المحاضرة");
      setLessonTitle("");
      setLessonPdfUrl("");
      setIsLessonDialogOpen(false);
      fetchData(false);
      revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
    }
  };

  const handleUpdateLesson = async () => {
    if (!activeLesson || !editLessonForm.title) return;
    const { error } = await supabase
      .from("lessons")
      .update({
        title: editLessonForm.title,
        resources_pdf_url: editLessonForm.resources_pdf_url,
      })
      .eq("id", activeLesson.id);

    if (error) toast.error(`خطأ: ${error.message}`);
    else {
      toast.success("تم تحديث المحاضرة");
      setIsEditLessonDialogOpen(false);
      fetchData(false);
      revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
    }
  };

  const handleAddContent = async () => {
    if (!contentForm.title || !activeLesson) return;
    if (contentForm.content_type === "quiz" && !contentForm.quiz_id) {
      toast.error("يرجى اختيار اختبار من القائمة");
      return;
    }

    const payload: any = {
      lesson_id: activeLesson.id,
      title: contentForm.title,
      content_type: contentForm.content_type,
      order_index: activeLesson.content_items?.length || 0,
      is_mandatory: contentForm.is_mandatory || false,
      is_free_preview: contentForm.is_free_preview || false,
    };

    if (contentForm.content_type === "video") {
      payload.video_url = contentForm.video_url || null;
      payload.video_duration_seconds = contentForm.video_duration_seconds || 0;
      payload.view_limit_enabled = contentForm.view_limit_enabled;
      payload.max_views = contentForm.view_limit_enabled ? (contentForm.max_views || null) : null;
    } else if (contentForm.content_type === "pdf") {
      payload.pdf_url = contentForm.pdf_url || null;
    } else if (contentForm.content_type === "quiz") {
      payload.quiz_id = contentForm.quiz_id;
    }

    // Also link quiz to this course
    if (contentForm.content_type === "quiz" && contentForm.quiz_id) {
      await supabase.from("quizzes").update({ course_id: courseId }).eq("id", contentForm.quiz_id);
    }

    const { error } = await supabase.from("lesson_contents").insert([payload]);

    if (error) {
      console.error("Insert error:", error);
      toast.error(`خطأ: ${error.message}`);
    } else {
      toast.success("تمت إضافة المحتوى");
      setContentForm({
        title: "",
        content_type: "video",
        video_url: "",
        pdf_url: "",
        video_duration_seconds: 0,
        is_mandatory: false,
        is_free_preview: false,
        quiz_id: "",
        view_limit_enabled: false,
        max_views: null,
      });
      setIsContentDialogOpen(false);
      fetchData(false);
      revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
    }
  };

  const deleteLesson = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm("هل أنت متأكد من الحذف؟")) return;
    setLessons(prev => prev.filter(l => l.id !== id));
    const { error } = await supabase.from("lessons").delete().eq("id", id);
    if (error) {
      toast.error("خطأ في الحذف");
      fetchData(false);
    } else {
      revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
    }
  };

  const deleteContent = async (id: string) => {
    if (!confirm("هل أنت متأكد من الحذف؟")) return;
    setLessons(prev => prev.map(l => ({
      ...l,
      content_items: l.content_items?.filter((item: any) => item.id !== id) || []
    })));
    const { error } = await supabase
      .from("lesson_contents")
      .delete()
      .eq("id", id);
    if (error) {
      toast.error("خطأ في حذف المحتوى");
      fetchData(false);
    } else {
      revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
    }
  };

  const handleUpdateContent = async () => {
    if (!activeContentItem || !editContentForm.title) return;

    const payload: any = {
      title: editContentForm.title,
      is_mandatory: editContentForm.is_mandatory || false,
      is_free_preview: editContentForm.is_free_preview || false,
    };

    if (activeContentItem.content_type === "video") {
      payload.video_url = editContentForm.video_url || null;
      payload.video_duration_seconds = editContentForm.video_duration_seconds || 0;
      payload.view_limit_enabled = editContentForm.view_limit_enabled;
      payload.max_views = editContentForm.view_limit_enabled ? (editContentForm.max_views || null) : null;
    } else if (activeContentItem.content_type === "pdf") {
      payload.pdf_url = editContentForm.pdf_url || null;
    }

    const { error } = await supabase
      .from("lesson_contents")
      .update(payload)
      .eq("id", activeContentItem.id);

    if (error) {
      toast.error(`خطأ في التحديث: ${error.message}`);
    } else {
      toast.success("تم تحديث الدرس بنجاح ✨");
      setIsEditContentDialogOpen(false);
      fetchData(false);
      revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
    }
  };

  const handleReorderLessons = async (newLessons: any[]) => {
    setLessons(newLessons);
    const updates = newLessons.map((l, i) => ({
      id: l.id,
      course_id: courseId,
      title: l.title,
      order_index: i,
    }));
    await supabase.from("lessons").upsert(updates);
    revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
  };

  const handleReorderContent = async (lessonId: string, newItems: any[]) => {
    const updatedLessons = lessons.map((l: any) => {
      if (l.id === lessonId) {
        return { ...l, content_items: newItems };
      }
      return l;
    });
    setLessons(updatedLessons);

    const updates = newItems.map((item, i) => ({
      id: item.id,
      lesson_id: lessonId,
      title: item.title,
      content_type: item.content_type,
      order_index: i,
    }));
    await supabase.from("lesson_contents").upsert(updates);
    revalidateCoursesAction(courseId); // 🚀 Automatic Invalidation
  };

  if (loading)
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-xl shadow-primary" />
      </div>
    );

  return (
    <div
      className={cn(
        "mx-auto space-y-4 pb-20 pt-6 px-4 rtl transition-all duration-500",
        viewMode === "relaxed" ? "max-w-[1100px]" : "max-w-[1500px]"
      )}
      dir="rtl"
    >
      {/* Dynamic Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md p-3 sm:p-2 rounded-2xl border border-slate-200 dark:border-slate-800 sticky top-4 z-50">
        <div className="flex items-center gap-2 px-1 sm:px-3 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
          <Link
            href="/admin/courses"
            className="hover:text-primary transition-colors"
          >
            الكورسات
          </Link>
          <ChevronRight className="w-3 h-3 text-slate-400" />
          <span className="text-slate-900 dark:text-white truncate max-w-[200px]">
            {course?.title || "تعديل المنهج"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setViewMode((v) => (v === "compact" ? "relaxed" : "compact"))
            }
            className="rounded-xl h-8 px-3 font-black text-[10px] gap-1.5 border-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:border-slate-700"
          >
            {viewMode === "compact" ? (
              <>
                توسيع العرض <Maximize2 className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                تصغير العرض <Minimize2 className="w-3.5 h-3.5" />
              </>
            )}
          </Button>

          <Link href={`/courses/${courseId}`} target="_blank">
            <Button
              variant="ghost"
              size="sm"
              className="rounded-xl h-8 px-3 font-black text-[10px] gap-1.5 hover:bg-primary hover:text-primary dark:hover:bg-primary/10"
            >
              <Eye className="w-3.5 h-3.5" /> معاينة
            </Button>
          </Link>
          <Button
            size="sm"
            onClick={() => router.back()}
            className="rounded-xl h-8 px-4 font-black text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/20"
          >
            إنهاء
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "grid gap-6 items-start transition-all duration-500",
          viewMode === "relaxed" ? "grid-cols-1" : "lg:grid-cols-12"
        )}
      >
        {/* Instructor Dashboard Section */}
        <div
          className={cn(
            "space-y-4 sticky top-20",
            viewMode === "relaxed"
              ? "relative top-0 w-full"
              : "lg:col-span-4"
          )}
        >
          <div
            className={cn(
              "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] shadow-sm relative overflow-hidden transition-all duration-500",
              viewMode === "relaxed" ? "p-10" : "p-6"
            )}
          >
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl -mr-16 -mt-16" />
            <div className="relative z-10 space-y-8">
              <div className="flex items-center gap-5">
                <div
                  className={cn(
                    "rounded-2xl bg-primary text-primary flex items-center justify-center shadow-lg shadow-primary shrink-0 transition-all",
                    viewMode === "relaxed" ? "w-16 h-16" : "w-14 h-14"
                  )}
                >
                  <Settings2
                    className={viewMode === "relaxed" ? "w-8 h-8" : "w-7 h-7"}
                  />
                </div>
                <div>
                  <h1
                    className={cn(
                      "font-black text-slate-900 dark:text-white leading-tight transition-all",
                      viewMode === "relaxed" ? "text-3xl" : "text-xl"
                    )}
                  >
                    {course?.title || "منهج الكورس"}
                  </h1>
                  <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest">
                    لوحة إدارة المحتوى والفصول
                  </p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-1 bg-slate-50 dark:bg-slate-800/50 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 text-center shadow-inner">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    المحاضرات
                  </p>
                  <p className="text-3xl font-black text-primary drop-shadow-sm">
                    {lessons.length}
                  </p>
                </div>
                <div className="flex-1 bg-slate-50 dark:bg-slate-800/50 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 text-center shadow-inner">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    المحتويات
                  </p>
                  <p className="text-3xl font-black text-emerald-600 drop-shadow-sm">
                    {lessons.reduce(
                      (acc, curr) => acc + (curr.content_items?.length || 0),
                      0
                    )}
                  </p>
                </div>
              </div>

              <Button
                onClick={() => setIsLessonDialogOpen(true)}
                className={cn(
                  "w-full rounded-[1.5rem] bg-primary hover:opacity-90 shadow-xl shadow-primary gap-3 font-black transition-all text-primary",
                  viewMode === "relaxed" ? "h-16 text-lg" : "h-14 text-sm"
                )}
              >
                <PlusCircle
                  className={viewMode === "relaxed" ? "w-6 h-6" : "w-5 h-5"}
                />{" "}
                أضف محاضرة جديدة
              </Button>
            </div>
          </div>
        </div>

        {/* Content Builder Area */}
        <div
          className={cn(
            "space-y-4",
            viewMode === "relaxed" ? "w-full" : "lg:col-span-8"
          )}
        >
          {lessons.length === 0 ? (
             <div className="py-24 text-center bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800">
                <div className="w-24 h-24 bg-primary dark:bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-6 text-primary">
                   <Layout className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mb-2">لا توجد محاضرات بعد</h3>
                <p className="text-slate-500 font-medium max-w-sm mx-auto">ابدأ بإضافة أول محاضرة لبناء منهجك التعليمي وتقسيمه إلى وحدات منظمة.</p>
             </div>
          ) : (
            <Reorder.Group
              axis="y"
              values={lessons}
              onReorder={handleReorderLessons}
              className="space-y-5"
            >
              {lessons.map((lesson, idx) => (
                <Reorder.Item
                  key={lesson.id}
                  value={lesson}
                  transition={{ type: "tween", duration: 0 }}
                  className={cn(
                    "bg-white dark:bg-slate-900 rounded-[2rem] border transition-all duration-300 overflow-hidden",
                    expandedLessons[lesson.id]
                      ? "border-primary shadow-xl shadow-primary ring-4 ring-primary/20 dark:border-primary/50"
                      : "border-slate-100 dark:border-slate-800"
                  )}
                >
                  <div
                    className={cn(
                      "cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 select-none transition-colors",
                      expandedLessons[lesson.id] ? "bg-slate-50/50 dark:bg-slate-800/20" : "hover:bg-slate-50 dark:hover:bg-slate-800/50",
                      viewMode === "relaxed" ? "px-6 py-6 sm:px-8 sm:py-8" : "px-4 py-4 sm:px-6 sm:py-5"
                    )}
                    onClick={() => toggleLesson(lesson.id)}
                  >
                    <div className="flex items-center gap-4 md:gap-6 w-full md:w-auto">
                      <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-primary transition-colors hidden md:block">
                        <GripVertical className="w-5 h-5" />
                      </div>
                      <div
                        className={cn(
                          "rounded-2xl flex items-center justify-center font-black transition-all shadow-sm shrink-0",
                          expandedLessons[lesson.id]
                            ? "bg-primary text-primary shadow-primary"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500",
                          viewMode === "relaxed"
                            ? "w-16 h-16 text-2xl"
                            : "w-12 h-12 text-base"
                        )}
                      >
                        {idx + 1}
                      </div>
                      <div className="truncate">
                        <h3
                          className={cn(
                            "font-black text-slate-900 dark:text-white truncate tracking-tight transition-all",
                            viewMode === "relaxed" ? "text-2xl" : "text-lg"
                          )}
                        >
                          {lesson.title}
                        </h3>
                        <div className="flex items-center gap-3 mt-1.5 opacity-90">
                           <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest flex items-center gap-1 bg-emerald-500/5 px-2 py-0.5 rounded-lg border border-emerald-500/10">
                              <CheckCircle2 size={12} /> {lesson.content_items?.length || 0} درس
                           </span>
                           {lesson.resources_pdf_url && (
                             <span className="text-blue-500 text-[10px] font-black flex items-center gap-1 bg-blue-500/5 px-2 py-0.5 rounded-lg border border-blue-500/10 shadow-sm">
                               <FileText size={12} /> مصادر المحاضره (PDF)
                             </span>
                           )}
                           {!lesson.resources_pdf_url && (
                             <span className="text-slate-400 text-[10px] font-black flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                               <AlertCircle size={12} /> لا توجد مصادر
                             </span>
                           )}
                        </div>
                      </div>
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-2 md:gap-3 justify-start md:justify-end"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setActiveLesson(lesson);
                          setEditLessonForm({ 
                            title: lesson.title, 
                            resources_pdf_url: lesson.resources_pdf_url || "" 
                          });
                          setIsEditLessonDialogOpen(true);
                        }}
                        className="rounded-xl h-10 px-3 font-black text-[11px] gap-2 border border-slate-200 dark:bg-slate-800"
                      >
                        <Settings2 className="w-4 h-4" /> تعديل المحاضره
                      </Button>
                      <Button
                        onClick={() => {
                          setActiveLesson(lesson);
                          setIsContentDialogOpen(true);
                        }}
                        size="sm"
                        className={cn(
                          "rounded-xl md:rounded-2xl font-black bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/20 gap-2 text-white transition-all",
                          viewMode === "relaxed"
                            ? "h-14 px-6 text-sm"
                            : "h-10 px-4 text-[11px]"
                        )}
                      >
                        <Plus className="w-4 h-4" /> <span className="hidden md:inline">أضف محتوى</span>
                      </Button>
                      <Button
                        onClick={(e) => deleteLesson(lesson.id, e)}
                        variant="ghost"
                        className={cn(
                          "text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl md:rounded-2xl transition-all",
                          viewMode === "relaxed" ? "h-14 w-14" : "h-10 w-10"
                        )}
                      >
                        <Trash2 className="w-5 h-5" />
                      </Button>
                      <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 mx-1 hidden md:block" />
                      <div className="text-slate-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 w-10 h-10 rounded-xl items-center justify-center shadow-sm hidden md:flex transition-transform">
                        {expandedLessons[lesson.id] ? (
                          <ChevronUp className="w-5 h-5" />
                        ) : (
                          <ChevronDown className="w-5 h-5" />
                        )}
                      </div>
                    </div>
                  </div>

                  {expandedLessons[lesson.id] && (
                      <div
                        className={cn(
                          "border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/50",
                          viewMode === "relaxed"
                            ? "px-8 pb-8 pt-6"
                            : "px-6 pb-6 pt-4"
                        )}
                      >
                        <div className="space-y-3">
                          {lesson.content_items?.length === 0 ? (
                            <div className="text-center py-10 bg-white/50 dark:bg-slate-950/50 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-[2rem]">
                              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-full inline-block">
                                لا يوجد محتوى. انقر على "أضف محتوى" للبدء بالبناء!
                              </p>
                            </div>
                          ) : (
                            <Reorder.Group
                              axis="y"
                              values={lesson.content_items}
                              onReorder={(items) =>
                                handleReorderContent(lesson.id, items)
                              }
                              className="grid grid-cols-1 gap-3"
                            >
                              {lesson.content_items.map((item: any) => (
                                <Reorder.Item
                                  key={item.id}
                                  value={item}
                                  transition={{ type: "tween", duration: 0 }}
                                  className={cn(
                                    "flex items-center justify-between bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl group hover:border-primary/50 shadow-sm hover:shadow-lg hover:shadow-primary/5 transition-all",
                                    viewMode === "relaxed" ? "p-6" : "p-4"
                                  )}
                                >
                                  <div className="flex items-center gap-4 md:gap-5 w-full">
                                    <div className="cursor-grab active:cursor-grabbing text-slate-300 group-hover:text-primary hidden xl:block">
                                      <GripVertical className="w-5 h-5" />
                                    </div>
                                    <div
                                      className={cn(
                                        "rounded-xl flex items-center justify-center text-white shadow-sm transition-all shrink-0",
                                        item.content_type === "video"
                                          ? "bg-rose-500"
                                          : item.content_type === "quiz"
                                          ? "bg-amber-500"
                                          : "bg-sky-500",
                                        viewMode === "relaxed"
                                          ? "w-11 h-11"
                                          : "w-9 h-9"
                                      )}
                                    >
                                      {item.content_type === "video" ? (
                                        <Video className="w-6 h-6" />
                                      ) : item.content_type === "quiz" ? (
                                        <BrainCircuit className="w-6 h-6" />
                                      ) : (
                                        <FileText className="w-6 h-6" />
                                      )}
                                    </div>
                                    <div className="flex-1 w-full min-w-0">
                                      <p
                                        className={cn(
                                          "font-black text-slate-800 dark:text-white transition-all truncate",
                                          viewMode === "relaxed"
                                            ? "text-lg"
                                            : "text-[13px]"
                                        )}
                                      >
                                        {item.title}
                                      </p>
                                      <div className="flex items-center gap-2 mt-1">
                                        <span className={cn(
                                          "text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-lg",
                                           item.content_type === "video"
                                            ? "bg-rose-50 text-rose-500 dark:bg-rose-500/10"
                                            : item.content_type === "quiz"
                                            ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10"
                                            : "bg-sky-50 text-sky-500 dark:bg-sky-500/10"
                                        )}>
                                          {item.content_type === "video"
                                            ? "شرح فيديو"
                                            : item.content_type === "quiz"
                                            ? "اختبار"
                                            : "ملخص PDF"}
                                        </span>
                                        {item.is_mandatory && (
                                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-red-50 text-red-600 dark:bg-red-500/10 flex items-center gap-1">
                                            <Lock className="w-2.5 h-2.5" /> إلزامي
                                          </span>
                                        )}
                                        {item.video_duration_seconds > 0 && (
                                          <span className="text-[10px] font-black text-primary bg-primary dark:bg-primary/10 dark:text-primary px-2 py-0.5 rounded-lg">
                                            {Math.floor(
                                              item.video_duration_seconds / 60
                                            )}
                                            :
                                            {String(
                                              item.video_duration_seconds % 60
                                            ).padStart(2, "0")}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 md:opacity-0 group-hover:opacity-100 transition-all shrink-0 mr-2">
                                    <Button
                                      onClick={() => {
                                        setActiveContentItem(item);
                                        setEditContentForm({
                                          title: item.title || "",
                                          content_type: item.content_type,
                                          video_url: item.video_url || "",
                                          pdf_url: item.pdf_url || "",
                                          video_duration_seconds: item.video_duration_seconds || 0,
                                          is_mandatory: item.is_mandatory || false,
                                          is_free_preview: item.is_free_preview || false,
                                          quiz_id: item.quiz_id || "",
                                          view_limit_enabled: item.view_limit_enabled || false,
                                          max_views: item.max_views || null,
                                        });
                                        setIsEditContentDialogOpen(true);
                                      }}
                                      variant="ghost"
                                      className="w-10 h-10 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-2xl transition-all"
                                      title="تعديل الدرس"
                                    >
                                      <Settings2 className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      onClick={() => deleteContent(item.id)}
                                      variant="ghost"
                                      className="w-10 h-10 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-2xl transition-all"
                                      title="حذف الدرس"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </Reorder.Item>
                              ))}
                            </Reorder.Group>
                          )}
                        </div>
                      </div>
                    )}
                </Reorder.Item>
              ))}
            </Reorder.Group>
          )}
        </div>
      </div>

      {/* Add Lesson Dialog */}
      <Dialog open={isLessonDialogOpen} onOpenChange={setIsLessonDialogOpen}>
        <DialogContent
          className="w-[95vw] md:w-full max-w-xl p-0 border-none rounded-[3rem] bg-white dark:bg-slate-950 rtl shadow-2xl overflow-hidden"
          dir="rtl"
        >
          <div className="h-2 bg-primary w-full" />
          <div className="p-6 md:p-10">
            <DialogHeader className="items-start mb-8 text-right">
              <div className="w-16 h-16 rounded-2xl bg-primary dark:bg-primary/20 text-primary flex items-center justify-center mb-4">
                 <Layout className="w-8 h-8" />
              </div>
              <DialogTitle className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                بناء فصل دراسي
              </DialogTitle>
              <DialogDescription className="font-bold text-slate-500 text-base mt-2">
                حدد اسماً واضحاً لمجلد الفصل الذي سيشمل الدروس.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6 flex flex-col items-center">
              <div className="space-y-2 w-full">
                <Label className="font-black text-xs uppercase tracking-widest text-[#8896B3]">عنوان المحاضرة (الفصل)</Label>
                <Input
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="مثال: الباب الأول - مقدمة شاملة"
                  className="h-16 rounded-[1.5rem] border-2 border-slate-200 dark:border-slate-800 px-6 text-lg font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary w-full bg-slate-50 dark:bg-slate-900"
                />
              </div>
              
              <div className="space-y-2 w-full">
                <Label className="font-black text-xs uppercase tracking-widest text-[#8896B3]">رابط المذكرة أو المصدر (PDF)</Label>
                <Input
                  value={lessonPdfUrl}
                  onChange={(e) => setLessonPdfUrl(e.target.value)}
                  onKeyDown={(e) => { if(e.key === 'Enter') handleAddLesson(); }}
                  dir="ltr"
                  placeholder="https://..."
                  className="h-16 rounded-[1.5rem] border-2 border-slate-200 dark:border-slate-800 px-6 text-lg font-bold focus:ring-4 focus:ring-primary/10 focus:border-primary w-full bg-slate-50 dark:bg-slate-900"
                />
                <p className="text-[10px] font-bold text-slate-400 mt-1">اختياري. ستظهر ملفات المذكرة كخيار للتحميل لجميع طلاب هذه المحاضرة.</p>
              </div>
              <Button
                onClick={handleAddLesson}
                disabled={!lessonTitle.trim()}
                className="w-full h-16 bg-primary hover:opacity-90 rounded-[1.5rem] font-black text-lg text-primary shadow-xl shadow-primary transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                تثبيت وحدة الفصل
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Content Dialog Popup (Professional) */}
      <Dialog open={isContentDialogOpen} onOpenChange={setIsContentDialogOpen}>
        <DialogContent
          className="w-[95vw] md:w-full max-w-3xl p-0 border-none rounded-[3rem] bg-white dark:bg-slate-950 rtl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          dir="rtl"
        >
          <div className="h-2 bg-emerald-600 w-full shrink-0" />
          <div className="p-6 md:p-12 overflow-y-auto flex-1">
            <DialogHeader className="items-start mb-10 text-right">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 flex items-center justify-center mb-4">
                 <PlusCircle className="w-8 h-8" />
              </div>
              <DialogTitle className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                إضافة محتوى تعليمي
              </DialogTitle>
              <DialogDescription className="font-bold text-slate-500 text-base mt-2">
                 أنت تقوم الآن بإضافة محتوى داخل: <span className="text-emerald-600 dark:text-emerald-400 font-black">{activeLesson?.title}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-8">
              {/* Content type selector */}
              <div className="grid grid-cols-3 gap-4">
                {(["video", "pdf", "quiz"] as ContentType[]).map((type) => (
                  <button
                    key={type}
                    onClick={() =>
                      setContentForm({ ...contentForm, content_type: type })
                    }
                    className={cn(
                      "p-5 rounded-[2rem] border-2 transition-all flex flex-col items-center gap-3 group",
                      contentForm.content_type === type
                        ? type === "quiz"
                          ? "bg-amber-500 text-white border-transparent shadow-xl shadow-amber-500/20 scale-[1.02]"
                          : "bg-primary text-primary border-transparent shadow-xl shadow-primary scale-[1.02]"
                        : "bg-slate-50 dark:bg-slate-900/50 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 border-slate-100 hover:border-primary dark:border-slate-800 dark:hover:border-primary/50"
                    )}
                  >
                    <div className={cn(
                       "w-12 h-12 rounded-2xl flex items-center justify-center transition-colors",
                       contentForm.content_type === type ? "bg-white/20 text-white" : "bg-white dark:bg-slate-800 text-slate-500 group-hover:text-primary shadow-sm"
                    )}>
                      {type === "video" ? (
                        <Video className="w-6 h-6" />
                      ) : type === "quiz" ? (
                        <BrainCircuit className="w-6 h-6" />
                      ) : (
                        <FileText className="w-6 h-6" />
                      )}
                    </div>
                    <span className="text-[11px] font-black uppercase tracking-widest leading-none">
                      {type === 'video' ? 'درس فيديو' : type === 'quiz' ? 'اختبار' : 'مرفق PDF'}
                    </span>
                  </button>
                ))}
              </div>

              <div className="space-y-6">
                <div className="space-y-2">
                  <Label className="font-black text-xs uppercase tracking-widest text-slate-500 mr-2">
                    عنوان الدرس أو المحتوى
                  </Label>
                  <Input
                    value={contentForm.title}
                    onChange={(e) =>
                      setContentForm({ ...contentForm, title: e.target.value })
                    }
                    className="h-16 rounded-[1.5rem] border-2 border-slate-200 dark:border-slate-800 px-6 font-bold text-lg focus:border-indigo-600 bg-slate-50 dark:bg-slate-900"
                    placeholder="مثال: مقدمة عن اللغة العربية..."
                  />
                </div>

                {contentForm.content_type === "video" && (
                  <div className="space-y-6 bg-rose-50/50 dark:bg-rose-900/10 p-6 rounded-[2rem] border border-rose-100 dark:border-rose-900/50">
                    {/* رابط الفيديو */}
                    <div className="space-y-2">
                      <Label className="font-black text-xs text-rose-600 dark:text-rose-400 mr-2">
                        رابط الفيديو (YouTube)
                      </Label>
                      <Input
                        value={contentForm.video_url}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            video_url: e.target.value,
                          })
                        }
                        className="h-14 rounded-2xl border-rose-200 focus:border-rose-500 px-6 bg-white dark:bg-slate-900"
                        dir="ltr"
                        placeholder="https://www.youtube.com/watch?v=..."
                      />
                      <p className="text-[10px] font-bold text-emerald-600 mr-2">
                        💡 مدة الفيديو ستُجلب تلقائياً من YouTube عند أول مشاهدة للطالب
                      </p>
                    </div>

                    {/* ── View Limit Controls ── */}
                    <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-rose-500" />
                        <div>
                          <p className="font-black text-sm text-slate-900 dark:text-white">تفعيل حد المشاهدات</p>
                          <p className="text-[10px] font-bold text-slate-400">تحديد الحد الأقصى لمرات مشاهدة الطالب</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setContentForm(f => ({ ...f, view_limit_enabled: !f.view_limit_enabled, max_views: !f.view_limit_enabled ? 3 : null }))}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative",
                          contentForm.view_limit_enabled ? "bg-rose-500" : "bg-slate-200 dark:bg-slate-700"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                          contentForm.view_limit_enabled ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>

                    {contentForm.view_limit_enabled && (
                      <div className="space-y-2 bg-rose-50 dark:bg-rose-900/10 p-4 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                        <Label className="font-black text-xs text-rose-600 dark:text-rose-400 mr-2">
                          الحد الأقصى للمشاهدات لكل طالب
                        </Label>
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          value={contentForm.max_views ?? ""}
                          onChange={(e) => setContentForm({ ...contentForm, max_views: Number(e.target.value) || null })}
                          className="h-12 rounded-2xl border-rose-200 focus:border-rose-500 px-4 bg-white dark:bg-slate-900 font-bold"
                          placeholder="مثال: 3"
                        />
                        <p className="text-[10px] font-bold text-rose-400">
                          ⚠ المشاهدة تُحسب عند مشاهدة 40% أو أكثر من مدة الفيديو
                        </p>
                      </div>
                    )}

                    {/* ── إلزامي ── */}
                    <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-orange-100 dark:border-orange-900/30">
                      <div className="flex items-center gap-2">
                        <Lock className="w-4 h-4 text-orange-500" />
                        <div>
                          <p className="font-black text-sm text-slate-900 dark:text-white">محتوى إلزامي</p>
                          <p className="text-[10px] font-bold text-slate-400">يُحسب في التقدم الإجباري للطالب</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setContentForm(f => ({ ...f, is_mandatory: !f.is_mandatory }))}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative",
                          contentForm.is_mandatory ? "bg-orange-500" : "bg-slate-200 dark:bg-slate-700"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                          contentForm.is_mandatory ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>

                    {/* ── معاينة مجانية ── */}
                    <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-emerald-900/30">
                      <div className="flex items-center gap-2">
                        <Eye className="w-4 h-4 text-emerald-500" />
                        <div>
                          <p className="font-black text-sm text-slate-900 dark:text-white">معاينة مجانية</p>
                          <p className="text-[10px] font-bold text-slate-400">متاح للمشاهدة بدون اشتراك</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setContentForm(f => ({ ...f, is_free_preview: !f.is_free_preview }))}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative",
                          contentForm.is_free_preview ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                          contentForm.is_free_preview ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                  </div>
                )}

                {contentForm.content_type === "pdf" && (
                  <div className="space-y-2 bg-sky-50/50 dark:bg-sky-900/10 p-6 rounded-[2rem] border border-sky-100 dark:border-sky-900/50">
                    <Label className="font-black text-xs text-sky-600 dark:text-sky-400 mr-2">
                       رابط ملف المذكرة (PDF)
                    </Label>
                    <Input
                        value={contentForm.pdf_url}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            pdf_url: e.target.value,
                          })
                        }
                        className="h-14 rounded-2xl border-sky-200 focus:border-sky-500 px-6 bg-white dark:bg-slate-900"
                        dir="ltr"
                        placeholder="https://..."
                    />
                    <div className="flex gap-2 items-center text-sky-600 text-xs font-bold pt-2 mr-2">
                        <AlertCircle className="w-4 h-4" /> يجب إضافة مسار للملف ليتمكن الطالب من تحميله
                    </div>
                  </div>
                )}

                {/* Quiz picker */}
                {contentForm.content_type === "quiz" && (
                  <div className="space-y-4 bg-amber-50/50 dark:bg-amber-900/10 p-6 rounded-[2rem] border border-amber-100 dark:border-amber-800/50">
                    <Label className="font-black text-xs text-amber-600 dark:text-amber-400 mr-2 uppercase tracking-widest">اختر الاختبار</Label>
                    {availableQuizzes.length === 0 ? (
                      <div className="text-amber-600 text-sm font-bold py-4 text-center">
                        لا توجد اختبارات منشورة. قم بإنشاء وتفعيل اختبار من <Link href="/admin/quizzes" className="underline">لوحة الاختبارات</Link> أولاً.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {availableQuizzes.map((q: any) => (
                          <button
                            key={q.id}
                            onClick={() => setContentForm({ ...contentForm, quiz_id: q.id, title: contentForm.title || (q.title_ar || q.title) })}
                            className={cn(
                              "w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-right transition-all",
                              contentForm.quiz_id === q.id
                                ? "border-amber-500 bg-amber-50 dark:bg-amber-500/10"
                                : "border-slate-100 dark:border-slate-800 hover:border-amber-200"
                            )}
                          >
                            <BrainCircuit className={cn("w-5 h-5 shrink-0", contentForm.quiz_id === q.id ? "text-amber-500" : "text-slate-300")} />
                            <div className="flex-1 min-w-0">
                              <p className="font-black text-sm text-slate-900 dark:text-white truncate">{q.title_ar || q.title}</p>
                              <p className="text-[10px] font-bold text-slate-400">{q.duration_minutes} دقيقة • نجاح {q.passing_score}%</p>
                            </div>
                            {contentForm.quiz_id === q.id && <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Mandatory toggle */}
                    <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-amber-100 dark:border-amber-800/30">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-red-500" />
                        <div>
                          <p className="font-black text-sm text-slate-900 dark:text-white">اختبار إلزامي</p>
                          <p className="text-[10px] font-bold text-slate-400">لا يمكن تخطيه — يجب المحاولة للمتابعة</p>
                        </div>
                      </div>
                      <button
                        onClick={() => setContentForm(f => ({ ...f, is_mandatory: !f.is_mandatory }))}
                        className={cn(
                          "w-12 h-6 rounded-full transition-all relative",
                          contentForm.is_mandatory ? "bg-red-500" : "bg-slate-200 dark:bg-slate-700"
                        )}
                      >
                        <div className={cn(
                          "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                          contentForm.is_mandatory ? "right-0.5" : "left-0.5"
                        )} />
                      </button>
                    </div>
                  </div>
                )}

              </div>

              <div className="flex gap-4">
                  <Button
                    onClick={() => setIsContentDialogOpen(false)}
                    variant="ghost"
                    className="flex-1 h-16 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-[1.5rem] font-black text-lg text-slate-500"
                  >
                    إلغاء الأمر
                  </Button>
                  <Button
                    onClick={handleAddContent}
                    disabled={!contentForm.title.trim()}
                    className="flex-[2] h-16 bg-emerald-600 hover:bg-emerald-700 rounded-[1.5rem] font-black text-lg text-white shadow-xl shadow-emerald-600/20 disabled:opacity-50"
                  >
                    إدراج الدرس بالقائمة ✨
                  </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Edit Content Item Dialog */}
      <Dialog open={isEditContentDialogOpen} onOpenChange={setIsEditContentDialogOpen}>
        <DialogContent
          className="max-w-2xl p-0 border-none rounded-[3rem] bg-white dark:bg-slate-950 rtl shadow-2xl overflow-hidden"
          dir="rtl"
        >
          <div className="h-2 bg-blue-600 w-full" />
          <div className="p-10 md:p-12">
            <DialogHeader className="items-start mb-8 text-right">
              <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-900/20 text-blue-600 flex items-center justify-center mb-4">
                <Settings2 className="w-8 h-8" />
              </div>
              <DialogTitle className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                تعديل الدرس
              </DialogTitle>
              <DialogDescription className="font-bold text-slate-500 text-base mt-2">
                تعديل بيانات: <span className="text-blue-600 dark:text-blue-400 font-black">{activeContentItem?.title}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6">
              {/* Title */}
              <div className="space-y-2">
                <Label className="font-black text-xs uppercase tracking-widest text-slate-500 mr-2">عنوان الدرس</Label>
                <Input
                  value={editContentForm.title}
                  onChange={(e) => setEditContentForm({ ...editContentForm, title: e.target.value })}
                  className="h-14 rounded-2xl border-2 border-slate-200 dark:border-slate-800 px-6 font-bold text-base focus:border-blue-500 bg-slate-50 dark:bg-slate-900"
                  placeholder="عنوان الدرس..."
                />
              </div>

              {/* Video fields */}
              {activeContentItem?.content_type === "video" && (
                <div className="space-y-5 bg-rose-50/50 dark:bg-rose-900/10 p-6 rounded-[2rem] border border-rose-100 dark:border-rose-900/50">
                  <div className="space-y-2">
                    <Label className="font-black text-xs text-rose-600 dark:text-rose-400 mr-2">رابط الفيديو (YouTube)</Label>
                    <Input
                      value={editContentForm.video_url}
                      onChange={(e) => setEditContentForm({ ...editContentForm, video_url: e.target.value })}
                      className="h-12 rounded-2xl border-rose-200 focus:border-rose-500 px-6 bg-white dark:bg-slate-900"
                      dir="ltr"
                      placeholder="https://www.youtube.com/watch?v=..."
                    />
                    <p className="text-[10px] font-bold text-slate-400 mr-2">
                      💡 مدة الفيديو ستُجلب تلقائياً من YouTube عند أول مشاهدة للطالب
                    </p>
                  </div>

                  {/* View Limit Controls */}
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-rose-500" />
                      <div>
                        <p className="font-black text-sm text-slate-900 dark:text-white">تفعيل حد المشاهدات</p>
                        <p className="text-[10px] font-bold text-slate-400">تحديد الحد الأقصى لمرات مشاهدة الطالب</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setEditContentForm(f => ({ ...f, view_limit_enabled: !f.view_limit_enabled, max_views: !f.view_limit_enabled ? 3 : null }))}
                      className={cn(
                        "w-12 h-6 rounded-full transition-all relative",
                        editContentForm.view_limit_enabled ? "bg-rose-500" : "bg-slate-200 dark:bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                        editContentForm.view_limit_enabled ? "right-0.5" : "left-0.5"
                      )} />
                    </button>
                  </div>

                  {editContentForm.view_limit_enabled && (
                    <div className="space-y-2 bg-rose-50 dark:bg-rose-900/10 p-4 rounded-2xl border border-rose-100 dark:border-rose-900/30">
                      <Label className="font-black text-xs text-rose-600 dark:text-rose-400 mr-2">الحد الأقصى للمشاهدات</Label>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        value={editContentForm.max_views ?? ""}
                        onChange={(e) => setEditContentForm({ ...editContentForm, max_views: Number(e.target.value) || null })}
                        className="h-12 rounded-2xl border-rose-200 focus:border-rose-500 px-4 bg-white dark:bg-slate-900 font-bold"
                        placeholder="مثال: 3"
                      />
                      <p className="text-[10px] font-bold text-rose-400">⚠ المشاهدة تُحسب عند مشاهدة 40% أو أكثر</p>
                    </div>
                  )}

                  {/* Mandatory */}
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-orange-100 dark:border-orange-900/30">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-orange-500" />
                      <div>
                        <p className="font-black text-sm text-slate-900 dark:text-white">محتوى إلزامي</p>
                        <p className="text-[10px] font-bold text-slate-400">يُحسب في التقدم الإجباري</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setEditContentForm(f => ({ ...f, is_mandatory: !f.is_mandatory }))}
                      className={cn(
                        "w-12 h-6 rounded-full transition-all relative",
                        editContentForm.is_mandatory ? "bg-orange-500" : "bg-slate-200 dark:bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                        editContentForm.is_mandatory ? "right-0.5" : "left-0.5"
                      )} />
                    </button>
                  </div>

                  {/* Free Preview */}
                  <div className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-100 dark:border-emerald-900/30">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-emerald-500" />
                      <div>
                        <p className="font-black text-sm text-slate-900 dark:text-white">معاينة مجانية</p>
                        <p className="text-[10px] font-bold text-slate-400">متاح للمشاهدة بدون اشتراك</p>
                      </div>
                    </div>
                    <button
                      onClick={() => setEditContentForm(f => ({ ...f, is_free_preview: !f.is_free_preview }))}
                      className={cn(
                        "w-12 h-6 rounded-full transition-all relative",
                        editContentForm.is_free_preview ? "bg-emerald-500" : "bg-slate-200 dark:bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                        editContentForm.is_free_preview ? "right-0.5" : "left-0.5"
                      )} />
                    </button>
                  </div>
                </div>
              )}

              {/* PDF field */}
              {activeContentItem?.content_type === "pdf" && (
                <div className="space-y-2 bg-sky-50/50 dark:bg-sky-900/10 p-6 rounded-[2rem] border border-sky-100 dark:border-sky-900/50">
                  <Label className="font-black text-xs text-sky-600 dark:text-sky-400 mr-2">رابط ملف المذكرة (PDF)</Label>
                  <Input
                    value={editContentForm.pdf_url}
                    onChange={(e) => setEditContentForm({ ...editContentForm, pdf_url: e.target.value })}
                    className="h-12 rounded-2xl border-sky-200 focus:border-sky-500 px-6 bg-white dark:bg-slate-900"
                    dir="ltr"
                    placeholder="https://..."
                  />
                </div>
              )}

              {/* Quiz - read only info */}
              {activeContentItem?.content_type === "quiz" && (
                <div className="p-5 bg-amber-50/50 dark:bg-amber-900/10 rounded-[2rem] border border-amber-100 dark:border-amber-800/50">
                  <div className="flex items-center gap-3">
                    <BrainCircuit className="w-5 h-5 text-amber-500" />
                    <div>
                      <p className="font-black text-sm text-slate-900 dark:text-white">الاختبار المرتبط</p>
                      <p className="text-[10px] font-bold text-slate-400">لتغيير الاختبار، احذف هذا الدرس وأضف واحداً جديداً</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-4 pt-2">
                <Button
                  onClick={() => setIsEditContentDialogOpen(false)}
                  variant="ghost"
                  className="flex-1 h-14 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-[1.5rem] font-black text-slate-500"
                >
                  إلغاء
                </Button>
                <Button
                  onClick={handleUpdateContent}
                  disabled={!editContentForm.title.trim()}
                  className="flex-[2] h-14 bg-blue-600 hover:bg-blue-700 rounded-[1.5rem] font-black text-white shadow-xl shadow-blue-600/20 disabled:opacity-50"
                >
                  حفظ التعديلات ✨
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Lesson Dialog */}
      <Dialog open={isEditLessonDialogOpen} onOpenChange={setIsEditLessonDialogOpen}>
        <DialogContent className="max-w-[700px] bg-[#0C121E] border-white/5 rounded-[3rem] p-0 overflow-hidden shadow-2xl">
          <div className="p-8 md:p-12 space-y-10">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center text-blue-500 shadow-xl shadow-blue-500/5">
                <Settings2 size={32} />
              </div>
              <div>
                <DialogTitle className="text-3xl font-black text-white leading-tight">تعديل المحاضرة</DialogTitle>
                <DialogDescription className="text-xs font-bold text-[#8896B3] mt-2 uppercase tracking-widest">
                  تعديل العنوان وإضافة مراجعات ومذكرات الفصل الكامل
                </DialogDescription>
              </div>
            </div>

            <div className="space-y-8">
              <div className="space-y-3">
                <Label className="text-xs font-black text-blue-500 mr-2 uppercase tracking-widest">عنوان المحاضرة</Label>
                <Input
                  value={editLessonForm.title}
                  onChange={(e) => setEditLessonForm({ ...editLessonForm, title: e.target.value })}
                  placeholder="مثال: الباب الأول - مقدمة المادة"
                  className="h-16 rounded-2xl border-white/5 bg-white/5 focus:bg-white/10 text-lg font-black text-white px-8 transition-all"
                />
              </div>

              <div className="space-y-3">
                <Label className="text-xs font-black text-emerald-500 mr-2 uppercase tracking-widest">رابط المذكرة الشاملة (PDF)</Label>
                <Input
                  value={editLessonForm.resources_pdf_url}
                  onChange={(e) => setEditLessonForm({ ...editLessonForm, resources_pdf_url: e.target.value })}
                  placeholder="https://..."
                  dir="ltr"
                  className="h-16 rounded-2xl border-white/5 bg-white/5 focus:bg-white/10 text-lg font-black text-white px-8 transition-all"
                />
                <p className="text-[10px] text-[#8896B3] font-bold mr-2">هذا الملف سيظهر كـ "مصدر" أساسي لكل محتويات هذه المحاضرة في صفحة الطالب.</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Button
                variant="ghost"
                onClick={() => setIsEditLessonDialogOpen(false)}
                className="flex-1 h-16 bg-white/5 hover:bg-white/10 rounded-[1.5rem] font-black text-lg text-[#8896B3]"
              >
                إلغاء الأمر
              </Button>
              <Button
                onClick={handleUpdateLesson}
                disabled={!editLessonForm.title.trim()}
                className="flex-[2] h-16 bg-blue-600 hover:bg-blue-500 rounded-[1.5rem] font-black text-lg text-white shadow-xl shadow-blue-500/20 disabled:opacity-50"
              >
                تحديث بيانات المحاضرة ✨
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
