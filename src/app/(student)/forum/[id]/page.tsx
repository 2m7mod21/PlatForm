import React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Headphones, MessageSquare, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ForumSidebar } from "@/components/forum/ForumSidebar";
import { formatRelativeTime } from "@/lib/utils";
import { ForumReplyBox } from "@/components/forum/ForumReplyBox";
import { ForumRealtimeRefresh } from "@/components/forum/ForumRealtimeRefresh";

export const dynamic = "force-dynamic";

type QuestionRecord = {
  id: string;
  title: string;
  content: string;
  created_at: string;
  user_id: string | null;
  category_id: string | null;
  image_url?: string | null;
};

type AnswerRecord = {
  id: string;
  content: string;
  is_accepted: boolean | null;
  created_at: string;
  is_ai_generated: boolean | null;
  user_id: string | null;
};

function parseReplyContent(content: string) {
  const match = content.match(/^\[\[audio:(.+?)\]\]\s*/);
  if (!match) {
    return { audioUrl: null, text: content };
  }

  return {
    audioUrl: match[1],
    text: content.replace(match[0], "").trim(),
  };
}

export default async function QuestionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user: viewerUser },
  } = await supabase.auth.getUser();

  let { data: question, error: questionError } = await supabase
    .from("forum_questions")
    .select("id, title, content, created_at, user_id, category_id, image_url")
    .eq("id", id)
    .single();

  if (questionError && questionError.message?.toLowerCase().includes("image_url")) {
    const fallbackResult = await supabase
      .from("forum_questions")
      .select("id, title, content, created_at, user_id, category_id")
      .eq("id", id)
      .single();

    question = fallbackResult.data as typeof question;
  }

  if (!question) {
    return <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">السؤال غير موجود</div>;
  }

  const [{ data: answers }, { data: categories }, { data: authorProfile }, { data: categoryRecord }, { data: viewerProfile }] =
    await Promise.all([
      supabase
        .from("forum_answers")
        .select("id, content, is_accepted, created_at, is_ai_generated, user_id")
        .eq("question_id", id)
        .order("created_at", { ascending: true }),
      supabase.from("forum_categories").select("*").order("name"),
      question.user_id
        ? supabase.from("profiles").select("id, full_name, avatar_url, role, grade_level").eq("id", question.user_id).maybeSingle()
        : Promise.resolve({ data: null }),
      question.category_id
        ? supabase.from("forum_categories").select("id, name, slug").eq("id", question.category_id).maybeSingle()
        : Promise.resolve({ data: null }),
      viewerUser
        ? supabase.from("profiles").select("id, role, grade_level").eq("id", viewerUser.id).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  if (
    viewerProfile?.role === "student" &&
    viewerProfile.grade_level &&
    authorProfile?.grade_level &&
    viewerProfile.grade_level !== authorProfile.grade_level &&
    question.user_id !== viewerProfile.id
  ) {
    return <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">هذا السؤال غير متاح لصفك الدراسي</div>;
  }

  const answerRows = (answers || []) as AnswerRecord[];
  const answerUserIds = [...new Set(answerRows.map((answer) => answer.user_id).filter(Boolean))] as string[];
  const { data: answerProfiles } =
    answerUserIds.length > 0
      ? await supabase.from("profiles").select("id, full_name, role, avatar_url").in("id", answerUserIds)
      : { data: [] };

  const answerProfilesMap = new Map((answerProfiles || []).map((profile) => [profile.id, profile]));
  const normalizedQuestion = question as QuestionRecord;
  const normalizedTitle = normalizedQuestion.title.trim();
  const normalizedContent = normalizedQuestion.content.trim();
  const hideTitle =
    !normalizedTitle ||
    normalizedContent === normalizedTitle ||
    normalizedContent.startsWith(`${normalizedTitle}\n`) ||
    normalizedContent.startsWith(`${normalizedTitle}\r\n`);

  return (
    <div className="flex flex-col gap-8 pb-20 lg:flex-row-reverse rtl" dir="rtl">
      <ForumRealtimeRefresh questionId={id} />
      <div className="flex-1 space-y-8">
        <div className="flex items-center justify-between flex-row-reverse">
          <Link
            href="/forum"
            className="flex flex-row-reverse items-center gap-2 text-[11px] font-black uppercase tracking-widest text-slate-400 transition hover:text-indigo-600"
          >
            <ArrowRight className="h-4 w-4 rotate-180 transition-transform group-hover:-translate-x-1" />
            العودة لكل الأسئلة
          </Link>
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
            محادثة السؤال
          </div>
        </div>

        <div className="space-y-6 rounded-3xl border border-slate-200/60 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex flex-col items-start justify-between gap-4 border-b border-slate-100 pb-6 md:flex-row-reverse dark:border-slate-800">
            <div className="flex flex-row-reverse items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-100/50 bg-indigo-50 text-lg font-black text-indigo-600 shadow-sm dark:border-indigo-800/50 dark:bg-indigo-900/40">
                {(authorProfile?.full_name || "س")[0]}
              </div>
              <div className="text-right">
                <h3 className="text-base font-black text-slate-900 dark:text-white">{authorProfile?.full_name || "طالب"}</h3>
                <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  طرح السؤال في {categoryRecord?.name || "المنتدى"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              {formatRelativeTime(normalizedQuestion.created_at)}
            </div>
          </div>

          {!hideTitle ? (
            <h1 className="text-right text-2xl font-black leading-tight text-slate-900 dark:text-white md:text-3xl">
              {normalizedQuestion.title}
            </h1>
          ) : null}

          <div className="whitespace-pre-wrap text-right text-base font-bold leading-relaxed text-slate-600 dark:text-slate-300">
            {normalizedQuestion.content}
          </div>

          {normalizedQuestion.image_url ? (
            <div className="overflow-hidden rounded-[2rem] border border-slate-200 bg-slate-50">
              <div className="relative aspect-video w-full">
                <img src={normalizedQuestion.image_url} alt="مرفق السؤال" className="h-full w-full object-contain" />
              </div>
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between px-4 flex-row-reverse">
            <h2 className="flex flex-row-reverse items-center gap-2.5 text-lg font-black text-slate-900 dark:text-white">
              <MessageSquare className="h-5.5 w-5.5 text-indigo-600" />
              الردود ({answerRows.length})
            </h2>
          </div>

          <div className="space-y-6">
            {answerRows.length ? (
              answerRows.map((answer) => {
                const answerAuthor = answer.user_id ? answerProfilesMap.get(answer.user_id) : null;
                const parsedReply = parseReplyContent(answer.content);
                const isAdminReply = ["admin", "super_admin"].includes(answerAuthor?.role || "");

                return (
                  <div
                    key={answer.id}
                    className={`overflow-hidden rounded-3xl border p-6 shadow-sm transition-all ${
                      isAdminReply
                        ? "border-emerald-500/20 bg-emerald-50/10 dark:border-emerald-500/20"
                        : "border-slate-200/60 bg-white dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] font-bold text-slate-400">{formatRelativeTime(answer.created_at)}</div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black text-slate-700 dark:text-slate-200">
                            {answerAuthor?.full_name || "الإدارة"}
                          </span>
                          {isAdminReply ? (
                            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                              (admin)
                            </span>
                          ) : null}
                          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                            {answerAuthor?.avatar_url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={answerAuthor.avatar_url} alt={answerAuthor.full_name || "user"} className="h-full w-full object-cover" />
                            ) : (
                              <Headphones className="h-4 w-4" />
                            )}
                          </div>
                        </div>
                      </div>

                      {parsedReply.audioUrl ? <audio controls src={parsedReply.audioUrl} className="h-10 w-full" /> : null}
                      {parsedReply.text ? (
                        <div className="whitespace-pre-wrap text-right text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-300">
                          {parsedReply.text}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
                <ShieldCheck className="mx-auto mb-4 h-10 w-10 text-slate-300" />
                <h3 className="mb-2 text-xl font-black text-slate-900 dark:text-white">السؤال قيد المراجعة</h3>
                <p className="text-sm font-bold text-slate-500">
                  سيظهر الرد هنا فور إضافته من الإدارة، وستصلك تنبيهات بذلك داخل حسابك.
                </p>
              </div>
            )}
          </div>

          {viewerProfile?.id === question.user_id ? (
            <ForumReplyBox questionId={id} placeholder="أضف متابعة جديدة على رد الإدارة..." />
          ) : null}
        </div>
      </div>

      <aside className="w-full lg:w-80">
        <ForumSidebar categories={categories || []} />
      </aside>
    </div>
  );
}
