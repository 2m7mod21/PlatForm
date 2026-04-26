import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";

/**
 * Hook that tracks how long a student spends on the platform.
 * Creates a session_start record on mount and updates session_end on unmount.
 * Should be placed in the student layout to track across all student pages.
 */
export function useSessionTracker() {
  const { user } = useAuth();
  const sessionIdRef = useRef<string | null>(null);
  const sessionStartRef = useRef<number | null>(null);
  const isEndingRef = useRef(false);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const supabase = createClient();

  useEffect(() => {
    if (!user?.id) return;

    let isMounted = true;

    // Start session
    const startSession = async () => {
      if (sessionIdRef.current || isEndingRef.current) return;
      sessionStartRef.current = Date.now();
      try {
        const { data, error } = await supabase
          .from("student_sessions")
          .insert({
            student_id: user.id,
            started_at: new Date().toISOString(),
          })
          .select("id")
          .single();

        if (!error && data && isMounted) {
          sessionIdRef.current = data.id;
        }
      } catch {
        // Table may not exist yet - silently ignore
      }
    };

    startSession();

    // End session on page unload or unmount
    const endSession = async () => {
      if (!sessionIdRef.current || isEndingRef.current) return;
      isEndingRef.current = true;
      const endTime = Date.now();
      const startedAt = sessionStartRef.current ?? endTime;
      const durationMinutes = Math.max(1, Math.round((endTime - startedAt) / 60000));

      try {
        await supabase
          .from("student_sessions")
          .update({ 
            session_end: new Date(endTime).toISOString(),
            duration_minutes: durationMinutes,
          })
          .eq("id", sessionIdRef.current);
      } catch {
        // Table may not exist yet - silently ignore
      }
      
      sessionIdRef.current = null;
      sessionStartRef.current = null;
      isEndingRef.current = false;
    };

    const updateHeartbeat = async () => {
      if (!sessionIdRef.current || !sessionStartRef.current) return;

      const now = Date.now();
      const durationMinutes = Math.max(1, Math.round((now - sessionStartRef.current) / 60000));

      try {
        await supabase
          .from("student_sessions")
          .update({
            duration_minutes: durationMinutes,
          })
          .eq("id", sessionIdRef.current);
      } catch {
        // Table may not exist yet - silently ignore
      }
    };

    // Handle page visibility change (tab switch, minimize)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        void endSession();
      } else if (document.visibilityState === "visible" && user?.id) {
        void startSession();
      }
    };

    heartbeatRef.current = setInterval(() => {
      void updateHeartbeat();
    }, 60000);

    window.addEventListener("beforeunload", endSession);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      isMounted = false;
      if (heartbeatRef.current) {
        clearInterval(heartbeatRef.current);
        heartbeatRef.current = null;
      }
      void endSession();
      window.removeEventListener("beforeunload", endSession);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [supabase, user?.id]);
}
