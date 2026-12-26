import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Returns the signed-in user only when their profile role is admin/super_admin.
 * Returns null for signed-out users and non-admins. Server-only: never import
 * this from a Client Component.
 */
export async function getAdminUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Use admin client for profile lookup — bypasses RLS, avoids extra auth round-trip
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || !["admin", "super_admin"].includes(profile.role)) {
    return null;
  }

  return user;
}

/**
 * Throws unless the caller is a signed-in admin/super_admin.
 * Every Server Action / route handler that performs an admin operation
 * (especially anything using the service-role client) must call this first:
 * being imported by an admin page does not protect a Server Action.
 */
export async function verifyAdmin() {
  const user = await getAdminUser();
  if (!user) throw new Error("Unauthorized: Admin access required");
  return true;
}

/**
 * Throws unless the caller is the given user themselves or an admin.
 * Guards per-user cache-invalidation Server Actions, which are otherwise
 * callable by anyone with an arbitrary userId.
 */
export async function assertSelfOrAdmin(userId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");
  if (user.id === userId) return true;
  const adminUser = await getAdminUser();
  if (!adminUser) throw new Error("Unauthorized");
  return true;
}
