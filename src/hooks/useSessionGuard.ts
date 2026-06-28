"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

/**
 * useSessionGuard
 *
 * Polls the stateless /api/auth/session-watch endpoint every 40 seconds.
 * If another device logs in and invalidates this session's token:
 *   1. Signs out of local Supabase.
 *   2. Deletes the active HttpOnly session cookie.
 *   3. Prompts the user with a toast message.
 *   4. Redirects to /login.
 *
 * Polling prevents holding active open connections in Next.js which blocks serverless slots under load.
 */
export function useSessionGuard(userId?: string | null) {
  const lockedOutRef = useRef(false);

  useEffect(() => {
    if (!userId) return;

    const checkSession = async () => {
      if (lockedOutRef.current) return;
      try {
        const res = await fetch("/api/auth/session-watch");
        if (res.status === 401) {
          // Token deleted or session expired
          await performKick();
          return;
        }

        if (res.ok) {
          const data = await res.json();
          if (data.kicked) {
            await performKick();
          }
        }
      } catch (err) {
        console.warn("[SessionGuard] Session check failed, ignoring error.", err);
      }
    };

    const performKick = async () => {
      if (lockedOutRef.current) return;
      lockedOutRef.current = true;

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
    };

    // Perform an initial check in 5 seconds
    const initialCheck = setTimeout(checkSession, 5000);

    // Poll every 40 seconds (saves database load and fits standard serverless constraints)
    const intervalId = setInterval(checkSession, 40000);

    return () => {
      clearTimeout(initialCheck);
      clearInterval(intervalId);
    };
  }, [userId]);
}
