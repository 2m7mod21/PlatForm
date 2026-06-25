"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function ForumRealtimeRefresh({
  questionId,
}: {
  questionId: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const scheduleRefresh = () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = setTimeout(() => {
        router.refresh();
      }, 120);
    };

    const channel = supabase
      .channel(`student-forum-question-${questionId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "forum_answers", filter: `question_id=eq.${questionId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "forum_answers", filter: `question_id=eq.${questionId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "forum_answers", filter: `question_id=eq.${questionId}` },
        scheduleRefresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "forum_questions", filter: `id=eq.${questionId}` },
        scheduleRefresh,
      )
      .subscribe();

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [questionId, router, supabase]);

  return null;
}
