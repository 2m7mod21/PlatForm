"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle,
  Clock,
  Eye,
  MessageSquare,
  Pin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn, formatRelativeTime } from "@/lib/utils";
import { ForumReplyBox } from "@/components/forum/ForumReplyBox";
import { BulkDeleteDangerZone } from "@/components/admin/BulkDeleteDangerZone";
import { bulkDeleteForumQuestionsAdmin } from "@/app/actions/admin";

const PAGE_SIZE = 10;
const GRADE_FILTERS = ["all", "الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي"] as const;
const RESPONSE_FILTERS = ["all", "answered", "unanswered"] as const;

type ForumQuestionRow = {
  id: string;
  title: string;
  content: string;
  status: string;
  views: number;
  is_pinned: boolean;
  created_at: string;
  user: {
    id: string;
    full_name: string;
    grade_level: string | null;
  } | null;
  category: {
    name: string;
    slug: string;
  } | null;
  answers: Array<{
    id: string;
    content: string;
    created_at: string;
    is_accepted: boolean;
    user: {
      full_name: string;
      role?: string | null;
    } | null;
  }>;
};

function questionNeedsAdminReply(question: ForumQuestionRow) {
  const latestAnswer = question.answers[0];
  return question.answers.length === 0 || latestAnswer?.user?.role === "student";
}

function normalizeQuestionDisplay(title: string, content: string) {
  const normalizedTitle = title.trim();
  const normalizedContent = content.trim();

  if (!normalizedTitle) {
    return { hideTitle: true, content: normalizedContent };
  }

  if (normalizedContent === normalizedTitle) {
    return { hideTitle: true, content: normalizedTitle };
  }

  if (normalizedContent.startsWith(`${normalizedTitle}\n`)) {
    return { hideTitle: false, content: normalizedContent.slice(normalizedTitle.length).trim() };
  }

  if (normalizedContent.startsWith(`${normalizedTitle}\r\n`)) {
    return { hideTitle: false, content: normalizedContent.slice(normalizedTitle.length).trim() };
  }

  return { hideTitle: false, content: normalizedContent };
}

export default function AdminForumQuestions() {
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [gradeFilter, setGradeFilter] = useState<(typeof GRADE_FILTERS)[number]>("all");
  const [responseFilter, setResponseFilter] = useState<(typeof RESPONSE_FILTERS)[number]>("unanswered");
  const [questions, setQuestions] = useState<ForumQuestionRow[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchQuestions = async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true);
    }

    try {
      const { data, error } = await supabase
        .from("forum_questions")
        .select("id, title, content, status, views, is_pinned, created_at, user_id, category_id")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;

      const questionRows = (data || []) as Array<{
        id: string;
        title: string;
        content: string;
        status: string;
        views: number | null;
        is_pinned: boolean | null;
        created_at: string;
        user_id: string | null;
        category_id: string | null;
      }>;

      const questionIds = questionRows.map((question) => question.id);
      const userIds = [...new Set(questionRows.map((question) => question.user_id).filter(Boolean))] as string[];
      const categoryIds = [...new Set(questionRows.map((question) => question.category_id).filter(Boolean))] as string[];

      const [{ data: answers }, { data: profiles }, { data: categories }] = await Promise.all([
        questionIds.length > 0
          ? supabase
              .from("forum_answers")
              .select("id, question_id, content, created_at, is_accepted, user_id")
              .in("question_id", questionIds)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [] }),
        userIds.length > 0
          ? supabase.from("profiles").select("id, full_name, grade_level").in("id", userIds)
          : Promise.resolve({ data: [] }),
        categoryIds.length > 0
          ? supabase.from("forum_categories").select("id, name, slug").in("id", categoryIds)
          : Promise.resolve({ data: [] }),
      ]);

      const answerRows = (answers || []) as Array<{
        id: string;
        question_id: string;
        content: string;
        created_at: string;
        is_accepted: boolean | null;
        user_id: string | null;
      }>;

      const answerUserIds = [...new Set(answerRows.map((answer) => answer.user_id).filter(Boolean))] as string[];
      const { data: answerProfiles } =
        answerUserIds.length > 0
          ? await supabase.from("profiles").select("id, full_name, role").in("id", answerUserIds)
          : { data: [] };

      const profilesMap = new Map((profiles || []).map((profile: any) => [profile.id, profile]));
      const categoriesMap = new Map((categories || []).map((category: any) => [category.id, category]));
      const answerProfilesMap = new Map((answerProfiles || []).map((profile: any) => [profile.id, profile]));
      const answersByQuestion = new Map<string, ForumQuestionRow["answers"]>();

      for (const answer of answerRows) {
        const questionAnswers = answersByQuestion.get(answer.question_id) || [];
        questionAnswers.push({
          id: answer.id,
          content: answer.content,
          created_at: answer.created_at,
          is_accepted: Boolean(answer.is_accepted),
          user: answer.user_id ? (answerProfilesMap.get(answer.user_id) as { full_name: string } | undefined) || null : null,
        });
        answersByQuestion.set(answer.question_id, questionAnswers);
      }

      const nextQuestions = questionRows.map((item) => ({
          id: item.id,
          title: item.title,
          content: item.content,
          status: item.status,
          views: item.views || 0,
          is_pinned: Boolean(item.is_pinned),
          created_at: item.created_at,
          user: item.user_id ? (profilesMap.get(item.user_id) as ForumQuestionRow["user"]) || null : null,
          category: item.category_id ? (categoriesMap.get(item.category_id) as ForumQuestionRow["category"]) || null : null,
          answers: answersByQuestion.get(item.id) || [],
        }));

      setQuestions((current) => {
        const currentMap = new Map(current.map((question) => [question.id, question]));
        const hasFreshAdminQueueItem = nextQuestions.some((nextQuestion) => {
          if (!questionNeedsAdminReply(nextQuestion)) {
            return false;
          }

          const previousQuestion = currentMap.get(nextQuestion.id);
          if (!previousQuestion) {
            return true;
          }

          return (previousQuestion.answers[0]?.id || null) !== (nextQuestion.answers[0]?.id || null);
        });

        if (hasFreshAdminQueueItem) {
          setCurrentPage(1);
        }

        return nextQuestions;
      });
    } catch (error: any) {
      toast.error(error.message || "تعذر تحميل أسئلة المنتدى");
    } finally {
      if (!options?.silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void fetchQuestions();
  }, []);

  useEffect(() => {
    const scheduleRefresh = () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = setTimeout(() => {
        void fetchQuestions({ silent: true });
      }, 120);
    };

    const channel = supabase
      .channel("admin-forum-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "forum_questions" }, scheduleRefresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "forum_questions" }, scheduleRefresh)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "forum_questions" }, scheduleRefresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "forum_answers" }, scheduleRefresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "forum_answers" }, scheduleRefresh)
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "forum_answers" }, scheduleRefresh)
      .subscribe((status: any) => {
        if (status === "SUBSCRIBED") {
          void fetchQuestions({ silent: true });
        }
      });

    const handleVisibilityRefresh = () => {
      if (document.visibilityState === "visible") {
        void fetchQuestions({ silent: true });
      }
    };

    const pollingInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchQuestions({ silent: true });
      }
    }, 10000);

    document.addEventListener("visibilitychange", handleVisibilityRefresh);
    window.addEventListener("focus", handleVisibilityRefresh);

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      window.clearInterval(pollingInterval);
      document.removeEventListener("visibilitychange", handleVisibilityRefresh);
      window.removeEventListener("focus", handleVisibilityRefresh);
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((question) => {
      const haystack = [question.title, question.content, question.user?.full_name, question.category?.name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = !searchQuery.trim() || haystack.includes(searchQuery.trim().toLowerCase());
      const matchesGrade = gradeFilter === "all" || question.user?.grade_level === gradeFilter;
      const latestAnswer = question.answers[0];
      const latestReplyFromStudent = Boolean(latestAnswer?.user?.role === "student");
      const needsAdminReply = question.answers.length === 0 || latestReplyFromStudent;
      const matchesResponse =
        responseFilter === "all" ||
        (responseFilter === "answered" ? !needsAdminReply : needsAdminReply);
      return matchesSearch && matchesGrade && matchesResponse;
    });
  }, [questions, gradeFilter, responseFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pagedQuestions = useMemo(
    () => filteredQuestions.slice((safeCurrentPage - 1) * PAGE_SIZE, safeCurrentPage * PAGE_SIZE),
    [filteredQuestions, safeCurrentPage],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, gradeFilter, responseFilter]);

  const togglePin = async (question: ForumQuestionRow) => {
    const { error } = await supabase.from("forum_questions").update({ is_pinned: !question.is_pinned }).eq("id", question.id);

    if (error) {
      toast.error(error.message || "فشل تحديث التثبيت");
      return;
    }

    setQuestions((current) =>
      current.map((item) => (item.id === question.id ? { ...item, is_pinned: !item.is_pinned } : item)),
    );
  };

  const deleteQuestion = async (questionId: string) => {
    const { error } = await supabase.from("forum_questions").update({ status: "deleted" }).eq("id", questionId);

    if (error) {
      toast.error(error.message || "فشل حذف السؤال");
      return;
    }

    toast.success("تم إخفاء السؤال");
    setQuestions((current) => current.filter((item) => item.id !== questionId));
  };

  return (
    <div className="space-y-8 rtl pb-20" dir="rtl">
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#0B1220] p-8 shadow-2xl shadow-black/20">
        <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-indigo-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="text-right">
            <Link
              href="/admin/forum"
              className="mb-4 flex flex-row-reverse items-center gap-1 text-xs font-bold text-[#8B97B8] transition hover:text-white"
            >
              <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              إدارة المنتدى
            </Link>
            <h1 className="text-3xl font-black text-white">أسئلة الطلاب والردود</h1>
            <p className="mt-2 text-sm font-bold text-[#8B97B8]">
              تحصل التحديثات تلقائيًا كل 10 ثوانٍ، أو اضغط على زر التحديث يدويًا.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void fetchQuestions()}
              disabled={loading}
              className="flex items-center gap-2 rounded-2xl bg-white/5 border border-white/10 px-5 py-3 text-xs font-black text-white hover:bg-white/10 transition-all active:scale-95 disabled:opacity-50"
            >
              <div className={cn(loading ? "animate-spin" : "")}>
                <SlidersHorizontal className="h-4 w-4 rotate-90" />
              </div>
              تحديث البيانات
            </button>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between border-t border-white/5 pt-8">
          <div className="flex w-full flex-col gap-4 md:w-auto">
            <div className="relative w-full md:w-72">
              <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#73809F]" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="ابحث باسم الطالب أو السؤال"
                className="w-full rounded-2xl border border-white/10 bg-[#121A2D] py-3 pr-11 pl-4 text-sm font-bold text-white placeholder:text-[#66738F] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {GRADE_FILTERS.map((grade) => (
                <button
                  key={grade}
                  type="button"
                  onClick={() => setGradeFilter(grade)}
                  className={`rounded-2xl px-4 py-2 text-xs font-black transition ${
                    gradeFilter === grade ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" : "bg-white/5 text-[#B3BED8]"
                  }`}
                >
                  {grade === "all" ? "كل الصفوف" : grade}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {RESPONSE_FILTERS.map((filterKey) => (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setResponseFilter(filterKey)}
                  className={`rounded-2xl px-4 py-2 text-xs font-black transition ${
                    responseFilter === filterKey ? "bg-emerald-500 text-black" : "bg-white/5 text-[#B3BED8]"
                  }`}
                >
                  {filterKey === "all" ? "كل الحالات" : filterKey === "answered" ? "تم الرد عليها" : "بدون رد"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { label: "إجمالي الأسئلة", value: questions.length, icon: MessageSquare },
          {
            label: "تم الرد عليها",
            value: questions.filter((item) => {
              const latestAnswer = item.answers[0];
              return item.answers.length > 0 && latestAnswer?.user?.role !== "student";
            }).length,
            icon: CheckCircle,
          },
          {
            label: "بدون رد",
            value: questions.filter((item) => {
              const latestAnswer = item.answers[0];
              return item.answers.length === 0 || latestAnswer?.user?.role === "student";
            }).length,
            icon: Clock,
          },
        ].map((item) => (
          <div key={item.label} className="rounded-3xl border border-white/10 bg-[#0B1220] p-5 shadow-2xl shadow-black/20">
            <div className="mb-4 flex items-center justify-between">
              <div className="rounded-2xl bg-white/5 p-3 text-[#C7D1EB]">
                <item.icon className="h-5 w-5" />
              </div>
              <span className="text-3xl font-black text-white">{item.value}</span>
            </div>
            <p className="text-sm font-black text-[#8B97B8]">{item.label}</p>
          </div>
        ))}
      </div>

      <BulkDeleteDangerZone
        title="حذف جماعي لأسئلة المنتدى"
        description="يمكنك حذف كل أسئلة المنتدى لكل الصفوف أو حذف أسئلة صف معين فقط. سيتم حذف الردود واللايكات المرتبطة بها أيضًا."
        entityLabel="سؤال"
        buttonLabel="حذف الأسئلة"
        onConfirm={bulkDeleteForumQuestionsAdmin}
        onCompleted={() => fetchQuestions({ silent: true })}
      />

      <div className="space-y-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-40 animate-pulse rounded-3xl border border-white/10 bg-[#0B1220]" />
          ))
        ) : pagedQuestions.length > 0 ? (
          <>
            {pagedQuestions.map((question) => {
              const isExpanded = expandedId === question.id;
              const answerCount = question.answers.length;
              const normalizedQuestion = normalizeQuestionDisplay(question.title, question.content);
              const latestAnswer = question.answers[0];
              const needsAdminReply = answerCount === 0 || latestAnswer?.user?.role === "student";

              return (
                <div key={question.id} className="overflow-hidden rounded-3xl border border-white/10 bg-[#0B1220] shadow-2xl shadow-black/20">
                  <div className="border-b border-white/10 p-6">
                    <div className="mb-4 flex items-start justify-between gap-4">
                      <div className="space-y-3 text-right">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-blue-500/15 px-3 py-1 text-[10px] font-black text-blue-300">
                            {question.category?.name || "عام"}
                          </span>
                          {question.user?.grade_level ? (
                            <span className="rounded-full bg-violet-500/15 px-3 py-1 text-[10px] font-black text-violet-300">
                              {question.user.grade_level}
                            </span>
                          ) : null}
                          {question.is_pinned ? (
                            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-[10px] font-black text-amber-300">
                              مثبت
                            </span>
                          ) : null}
                          <span className="rounded-full bg-white/5 px-3 py-1 text-[10px] font-black text-[#A8B2CE]">
                            {needsAdminReply ? "بانتظار رد الأدمن" : "تم الرد"}
                          </span>
                        </div>

                        {!normalizedQuestion.hideTitle ? <h3 className="text-xl font-black text-white">{question.title}</h3> : null}
                        <p className="max-w-4xl text-sm font-medium leading-7 text-[#C8D2EA]">{normalizedQuestion.content}</p>

                        <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold text-[#8B97B8]">
                          <span className="flex items-center gap-2">
                            <User className="h-4 w-4" />
                            {question.user?.full_name || "طالب"}
                          </span>
                          <span className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            {formatRelativeTime(question.created_at)}
                          </span>
                          <span className="flex items-center gap-2">
                            <Eye className="h-4 w-4" />
                            {question.views || 0} مشاهدة
                          </span>
                          <span className="flex items-center gap-2">
                            <MessageSquare className="h-4 w-4" />
                            {answerCount} رد
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void togglePin(question)}
                          className="rounded-2xl border border-white/10 bg-white/5 p-3 text-[#BAC5E1] transition hover:bg-white/10"
                          title="تثبيت السؤال"
                        >
                          <Pin className={cn("h-4 w-4", question.is_pinned && "fill-amber-300 text-amber-300")} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteQuestion(question.id)}
                          className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-3 text-rose-300 transition hover:bg-rose-500/20"
                          title="إخفاء السؤال"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Link
                        href={`/forum/${question.id}`}
                        className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-black text-[#C8D2EA] transition hover:bg-white/10"
                      >
                        فتح صفحة السؤال
                      </Link>

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : question.id)}
                        className="rounded-2xl bg-primary px-5 py-2 text-xs font-black text-primary-foreground shadow-lg shadow-primary/20 transition hover:opacity-90 active:scale-95"
                      >
                        {isExpanded ? "إخفاء الردود" : "عرض الردود والرد الآن"}
                      </button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="space-y-5 bg-[#0F1729] p-6">
                      <div className="space-y-3">
                        <h4 className="flex items-center gap-2 text-sm font-black text-white">
                          <ShieldCheck className="h-4 w-4 text-emerald-300" />
                          الردود الحالية
                        </h4>

                        {question.answers.length > 0 ? (
                          question.answers.map((answer) => (
                            <div key={answer.id} className="rounded-2xl border border-white/10 bg-[#121A2D] p-4">
                              <div className="mb-2 flex items-center justify-between gap-4">
                                <span className="text-sm font-black text-white">{answer.user?.full_name || "الإدارة"}</span>
                                <span className="text-[11px] font-bold text-[#7E8AA8]">{formatRelativeTime(answer.created_at)}</span>
                              </div>
                              <p className="whitespace-pre-wrap text-sm font-medium leading-7 text-[#D3DCF1]">{answer.content}</p>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-2xl border border-dashed border-white/10 bg-[#121A2D] p-5 text-center text-sm font-bold text-[#8B97B8]">
                            لا يوجد رد حتى الآن على هذا السؤال.
                          </div>
                        )}
                      </div>

                      <ForumReplyBox
                        questionId={question.id}
                        allowRecording
                        placeholder="اكتب الرد الذي سيظهر للطالب داخل صفحة السؤال أو سجّل ردًا صوتيًا..."
                        onSubmitted={() => fetchQuestions({ silent: true })}
                      />
                    </div>
                  ) : null}
                </div>
              );
            })}

            {totalPages > 1 ? (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  disabled={safeCurrentPage === 1}
                  className="rounded-2xl border border-white/10 bg-[#0B1220] px-4 py-2 text-sm font-black text-white disabled:opacity-50"
                >
                  السابق
                </button>
                <div className="rounded-2xl bg-white/5 px-4 py-2 text-sm font-black text-white">
                  صفحة {safeCurrentPage} من {totalPages}
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                  disabled={safeCurrentPage === totalPages}
                  className="rounded-2xl border border-white/10 bg-[#0B1220] px-4 py-2 text-sm font-black text-white disabled:opacity-50"
                >
                  التالي
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-3xl border border-dashed border-white/10 bg-[#0B1220] p-16 text-center">
            <MessageSquare className="mx-auto mb-4 h-12 w-12 text-[#5E6A86]" />
            <h3 className="mb-2 text-xl font-black text-white">لا توجد أسئلة مطابقة</h3>
            <p className="text-sm font-bold text-[#8B97B8]">جرّب تغيير البحث أو فلتر الصف الدراسي.</p>
          </div>
        )}
      </div>
    </div>
  );
}
