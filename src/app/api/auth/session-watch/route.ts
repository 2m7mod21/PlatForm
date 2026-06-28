import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/auth/session-watch
 *
 * Stateless session validation.
 * Returns { kicked: boolean } immediately without holding the connection open.
 * Extremely serverless-friendly, execution completes in <10ms.
 */
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientToken = req.cookies.get("manasa_session_token")?.value;

  if (!clientToken) {
    return NextResponse.json({ error: "No session token" }, { status: 401 });
  }

  const admin = createAdminClient();
  const userId = user.id;

  try {
    const { data, error } = await admin
      .from("user_active_sessions")
      .select("session_token")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      // On DB lookup error, fail-safe to not kicked to prevent false logouts
      return NextResponse.json({ kicked: false });
    }
    
    if (!data) {
      return NextResponse.json({ kicked: true });
    }

    const kicked = data.session_token !== clientToken;
    return NextResponse.json({ kicked });
  } catch {
    return NextResponse.json({ kicked: false });
  }
}
