"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BellRing, MessageSquare, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type ForumNotification = {
  id: string;
  title_ar: string | null;
  body_ar: string | null;
  action_url: string | null;
  metadata?: Record<string, unknown> | null;
  is_read?: boolean;
};

type NotificationInsertPayload = {
  new: ForumNotification & {
    type?: string | null;
  };
};

type ForumReplyPopupProps = {
  userId?: string | null;
};

export function ForumReplyPopup({ userId }: ForumReplyPopupProps) {
  const supabase = createClient();
  const [popupNotification, setPopupNotification] = useState<ForumNotification | null>(null);
  const seenKey = useMemo(() => `forum-popup-seen-${userId || "guest"}`, [userId]);

  useEffect(() => {
    if (!userId) return;

    const showIfNew = (notification: ForumNotification) => {
      const seenIds = JSON.parse(sessionStorage.getItem(seenKey) || "[]") as string[];
      if (seenIds.includes(notification.id)) return;

      sessionStorage.setItem(seenKey, JSON.stringify([...seenIds, notification.id]));
      setPopupNotification(notification);
    };

    const bootstrap = async () => {
      const { data } = await supabase
        .from("notifications")
        .select("id, title_ar, body_ar, action_url, metadata, is_read")
        .eq("user_id", userId)
        .eq("type", "support_reply")
        .eq("is_read", false)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) {
        showIfNew(data as ForumNotification);
      }
    };

    void bootstrap();

    const channel = supabase
      .channel(`forum-popup-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        async (payload: NotificationInsertPayload) => {
          const next = payload.new;
          if (next.type === "support_reply") {
            showIfNew({
              id: next.id,
              title_ar: next.title_ar,
              body_ar: next.body_ar,
              action_url: next.action_url,
              metadata: next.metadata,
              is_read: next.is_read,
            });
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [seenKey, supabase, userId]);

  if (!popupNotification) return null;

  return (
    <div className="fixed bottom-6 left-6 z-[80] w-[360px] max-w-[calc(100vw-32px)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-2xl rtl dark:border-slate-800 dark:bg-slate-950">
      <div className="bg-[var(--primary)]/8 p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <button type="button" onClick={() => setPopupNotification(null)} className="rounded-full p-1 text-slate-400 hover:bg-white/70">
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)]">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="text-right">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">{popupNotification.title_ar || "رد جديد من الإدارة"}</h4>
              <p className="mt-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                {popupNotification.body_ar || "تم الرد على سؤالك داخل المنتدى"}
              </p>
            </div>
          </div>
        </div>

        <Link
          href={popupNotification.action_url || "/forum"}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-4 py-3 text-sm font-black text-[var(--primary-foreground)]"
          onClick={() => setPopupNotification(null)}
        >
          <MessageSquare className="h-4 w-4" />
          الانتقال إلى السؤال
        </Link>
      </div>
    </div>
  );
}
