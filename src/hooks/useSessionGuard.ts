"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

/**
 * useSessionGuard
 *
 * Opens a Server-Sent Events connection to /api/auth/session-watch.
 * If the server reports that this session has been superseded by a newer login
 * (another device just signed in), the hook:
 *   1. Calls supabase.auth.signOut() to clear the local Supabase session.
 *   2. Calls DELETE /api/auth/session to clear the HttpOnly cookie.
 *   3. Shows a notification toast.
 *   4. Redirects to /login.
 *
 * This provides real-time single-active-session enforcement with a ~15 second
 * detection latency (the SSE poll interval).
 *
 * Place this hook inside any layout that wraps authenticated pages
 * (e.g. the student layout or a shared AuthGuard component).
 */
export function useSessionGuard(userId?: string | null) {
  const eventSourceRef = useRef<EventSource | null>(null);
  const lockedOutRef = useRef(false);

  useEffect(() => {
    if (!userId) return;

    // Only attach one listener at a time
    if (eventSourceRef.current) return;

    const es = new EventSource("/api/auth/session-watch");
    eventSourceRef.current = es;

    es.onmessage = async (event) => {
      try {
        const payload = JSON.parse(event.data) as { event: string };

        if (payload.event === "kicked" && !lockedOutRef.current) {
          lockedOutRef.current = true;
          es.close();
          eventSourceRef.current = null;

          // Sign out from Supabase locally
          const supabase = createClient();
          await supabase.auth.signOut();

          // Clear the HttpOnly session cookie via our API route
          await fetch("/api/auth/session", { method: "DELETE" });

          // Show the required informational toast
          toast.error(
            "تم تسجيل الدخول إلى حسابك على جهاز آخر. تم تسجيل خروجك تلقائياً.",
            {
              duration: 8000,
              id: "session-kicked",
            }
          );

          // Redirect to login — use replace so back button won't return here
          window.location.replace("/login?reason=session_conflict");
        }
      } catch {
        // Ignore unparseable messages
      }
    };

    es.onerror = () => {
      // EventSource automatically reconnects on network errors.
      // If it fails permanently the user just stays logged in until next
      // hard login — acceptable, no false logouts.
      console.warn("[SessionGuard] SSE connection error – will retry.");
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [userId]);
}
