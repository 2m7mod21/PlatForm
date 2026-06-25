import { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/session-watch
 *
 * Server-Sent Events stream.
 * The browser connects once and keeps the connection open.
 * Every 15 seconds the server re-validates the session token:
 *   - If the stored token still matches → send { event: "ok" }
 *   - If it has changed (another login) → send { event: "kicked" } and close
 *   - If the user is not authenticated at all → send { event: "kicked" } and close
 *
 * The client-side hook reads these events and logs the user out immediately.
 */
export async function GET(req: NextRequest) {
  // 1. Confirm the user is authenticated via Supabase session
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  // 2. Read the session token that this client presented in the cookie
  const clientToken = req.cookies.get("manasa_session_token")?.value;

  if (!clientToken) {
    return new Response("No session token", { status: 401 });
  }

  const admin = createAdminClient();
  const userId = user.id;

  // 3. Set up SSE stream
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();

      const send = (payload: object) => {
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(payload)}\n\n`));
        } catch {
          // Controller already closed
        }
      };

      const close = () => {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      // Helper: check if this client's token is still the active one
      const validateToken = async (): Promise<"ok" | "kicked" | "error"> => {
        try {
          const { data, error } = await admin
            .from("user_active_sessions")
            .select("session_token")
            .eq("user_id", userId)
            .maybeSingle();

          if (error) return "error";
          if (!data) return "kicked"; // Row deleted → session destroyed
          return data.session_token === clientToken ? "ok" : "kicked";
        } catch {
          return "error";
        }
      };

      // Send an initial ping so the client knows the connection is live
      send({ event: "connected" });

      // Poll every 15 seconds
      const INTERVAL_MS = 15_000;
      let alive = true;

      // Close the stream when the client disconnects
      req.signal.addEventListener("abort", () => {
        alive = false;
        close();
      });

      while (alive) {
        await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
        if (!alive) break;

        const status = await validateToken();

        if (status === "ok") {
          send({ event: "ok" });
        } else if (status === "kicked") {
          send({ event: "kicked" });
          alive = false;
          close();
        }
        // On transient "error" we silently skip to avoid false logouts
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // Disable Nginx buffering for SSE
    },
  });
}
