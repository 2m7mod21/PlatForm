import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/session
 *
 * Called immediately after a successful Supabase signInWithPassword.
 * - Generates a new session_token (UUID v4).
 * - Upserts it into user_active_sessions (replacing any previous token).
 * - Sets it as an HttpOnly cookie so every subsequent request carries it.
 *
 * Because we REPLACE the stored token, any other device still presenting the
 * old token is automatically invalidated — they get a 401 from the SSE
 * heartbeat and are logged out in real time.
 */
export async function POST(req: NextRequest) {
  // Verify that the request is from an authenticated user
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Generate a fresh, cryptographically random session token
  const sessionToken = randomUUID();

  // Upsert using service role (bypasses RLS) so we can always write
  const admin = createAdminClient();
  const { error: upsertError } = await admin
    .from("user_active_sessions")
    .upsert(
      {
        user_id: user.id,
        session_token: sessionToken,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

  if (upsertError) {
    console.error("[Session] Upsert error:", upsertError);
    return NextResponse.json({ error: "Failed to create session" }, { status: 500 });
  }

  // Deliver the token via an HttpOnly cookie (not accessible to JS → XSS proof)
  const response = NextResponse.json({ ok: true });
  response.cookies.set("manasa_session_token", sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days — Supabase refresh token lifetime
  });

  return response;
}

/**
 * DELETE /api/auth/session
 *
 * Called on explicit sign-out. Removes the active session row so no other
 * tab can "re-join" after sign-out, and clears the cookie.
 */
export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const admin = createAdminClient();
    await admin.from("user_active_sessions").delete().eq("user_id", user.id);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.delete("manasa_session_token");
  return response;
}
