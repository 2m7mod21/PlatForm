"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Clock, Eye, Heart, Headphones, MessageSquare, Pin, User } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import { toggleQuestionLike } from "@/app/actions/forum";

interface ForumQuestionCardProps {
  question: {
    id: string;
    title: string;
    content: string;
    user: {
      id: string;
      full_name: string;
      grade_level?: string | null;
    };
    category: {
      id?: string;
      name: string;
      slug: string;
    };
    views: number;
    answers_count: number;
    votes_count: number;
    has_accepted_answer: boolean;
    is_pinned: boolean;
    created_at: string;
    has_attachment?: boolean;
    liked_by_me?: boolean;
    latest_answers?: Array<{
      id: string;
      content: string;
      created_at: string;
      is_accepted: boolean;
      user: {
        full_name: string;
        role?: string | null;
        avatar_url?: string | null;
      } | null;
    }>;
  };
}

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

export function ForumQuestionCard({ question }: ForumQuestionCardProps) {
  const [isPending, startTransition] = useTransition();
  const [liked, setLiked] = useState(Boolean(question.liked_by_me));
  const [likesCount, setLikesCount] = useState(question.votes_count || 0);

  useEffect(() => {
    setLiked(Boolean(question.liked_by_me));
    setLikesCount(question.votes_count || 0);
  }, [question.liked_by_me, question.votes_count]);

  const shouldHideTitle = useMemo(() => {
    const normalizedTitle = question.title.trim();
    const normalizedContent = question.content.trim();
    return (
      !normalizedTitle ||
      normalizedContent === normalizedTitle ||
      normalizedContent.startsWith(`${normalizedTitle}\n`) ||
      normalizedContent.startsWith(`${normalizedTitle}\r\n`)
    );
  }, [question.content, question.title]);

  const handleLike = () => {
    startTransition(async () => {
      const nextLiked = !liked;
      const nextCount = Math.max(0, likesCount + (nextLiked ? 1 : -1));
      setLiked(nextLiked);
      setLikesCount(nextCount);

      const result = await toggleQuestionLike(question.id);
      if (result?.error) {
        setLiked(Boolean(question.liked_by_me));
        setLikesCount(question.votes_count || 0);
      }
    });
  };

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-sm transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      {question.is_pinned ? (
        <div className="absolute left-0 top-0 z-10 flex items-center gap-1.5 rounded-br-xl bg-amber-500 px-2.5 py-1 text-white">
          <Pin className="h-3.5 w-3.5 fill-current" />
          <span className="text-[10px] font-black uppercase tracking-widest">مثبت</span>
        </div>
      ) : null}

      <div className="space-y-4 p-6 text-right">
        <div className="flex flex-wrap items-center justify-between gap-3 flex-row-reverse">
          <div className="flex flex-wrap items-center gap-2.5 flex-row-reverse">
            <span className="rounded-lg border border-indigo-100/50 bg-indigo-50 px-2 py-0.5 text-[10px] font-black text-indigo-700 dark:border-indigo-800/50 dark:bg-indigo-900/40 dark:text-indigo-400">
              {question.category.name}
            </span>
            {question.user.grade_level ? (
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-black text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                {question.user.grade_level}
              </span>
            ) : null}
            <span
              className={`rounded-lg px-2 py-0.5 text-[10px] font-black ${
                question.answers_count > 0
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border border-amber-200 bg-amber-50 text-amber-700"
              }`}
            >
              {question.answers_count > 0 ? "تم الرد" : "بانتظار الرد"}
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-400 flex-row-reverse">
            <div className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatRelativeTime(question.created_at)}
            </div>
            <div className="flex items-center gap-1">
              <User className="h-3.5 w-3.5" />
              {question.user.full_name}
            </div>
          </div>
        </div>

        {!shouldHideTitle ? (
          <Link href={`/forum/${question.id}`} className="block">
            <h2 className="text-lg font-black leading-tight text-slate-900 transition-colors hover:text-indigo-600 dark:text-white">
              {question.title}
            </h2>
          </Link>
        ) : null}

        <div className="whitespace-pre-wrap text-sm font-medium leading-7 text-slate-600 dark:text-slate-300">
          {question.content}
        </div>

        {question.latest_answers?.length ? (
          <div className="space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/10">
            {question.latest_answers.map((answer) => {
              const parsedReply = parseReplyContent(answer.content);
              const isAdminReply = ["admin", "super_admin"].includes(answer.user?.role || "");

              return (
                <div key={answer.id} className="rounded-2xl bg-white/70 p-3 dark:bg-slate-900/60">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-[10px] font-bold text-slate-400">{formatRelativeTime(answer.created_at)}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                        {answer.user?.full_name || "الإدارة"}
                      </span>
                      {isAdminReply ? (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-black text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                          (admin)
                        </span>
                      ) : null}
                      <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        {answer.user?.avatar_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={answer.user.avatar_url} alt={answer.user.full_name || "user"} className="h-full w-full object-cover" />
                        ) : (
                          <Headphones className="h-4 w-4" />
                        )}
                      </div>
                    </div>
                  </div>

                  {parsedReply.audioUrl ? (
                    <audio controls src={parsedReply.audioUrl} className="mb-2 h-10 w-full" />
                  ) : null}

                  {parsedReply.text ? (
                    <p className="whitespace-pre-wrap text-sm font-medium leading-6 text-slate-700 dark:text-slate-300">
                      {parsedReply.text}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800 flex-row-reverse">
          <div className="flex items-center gap-5 text-[11px] font-bold text-slate-400 flex-row-reverse">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="h-4 w-4" />
              {question.answers_count} رد
            </div>
            <div className="flex items-center gap-1.5">
              <Eye className="h-4 w-4" />
              {question.views} مشاهدة
            </div>
          </div>

          <div className="flex items-center gap-3 flex-row-reverse">
            <button
              type="button"
              onClick={handleLike}
              disabled={isPending}
              className={`inline-flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-black transition ${
                liked
                  ? "bg-rose-50 text-rose-600 dark:bg-rose-950/30 dark:text-rose-300"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
              {likesCount}
            </button>

            <Link
              href={`/forum/${question.id}`}
              className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-black text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              عرض السؤال
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
