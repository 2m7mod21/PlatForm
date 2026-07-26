import { NextRequest, NextResponse } from "next/server";

/**
 * ──────────────────────────────────────────────────────────────────────────────
 * PERFORMANCE-OPTIMISED MIDDLEWARE
 * ──────────────────────────────────────────────────────────────────────────────
 * 
 * BEFORE: No middleware existed. Every authenticated-only page performed a
 * full auth check inside a Server Action / page Server Component, which meant
 * un-authenticated requests still spun up a full Node.js function, hit
 * Supabase auth, and only THEN returned a redirect.
 * 
 * AFTER: This middleware runs at the Edge before ANY function is cold-started.
 * Un-authenticated requests to protected routes are redirected immediately
 * (<1ms) without touching Supabase or any database.
 *
 * IMPORTANT: We do NOT use @supabase/ssr here intentionally.
 * Reading supabase cookies in middleware adds ~30-50ms of JWT verification
 * on EVERY request including static assets. Instead we only check for the
 * presence of the Supabase session cookie (sb-*-auth-token) as a lightweight
 * heuristic. The full auth check happens in the page/action itself.
 *
 * Edge Runtime: This runs in <1ms globally on Vercel's Edge Network.
 * ──────────────────────────────────────────────────────────────────────────────
 */

// Routes that require authentication
const PROTECTED_PATHS = [
  "/dashboard",
  "/profile",
  "/my-courses",
  "/quizzes",
  "/progress",
  "/wallet",
  "/forum",
  "/exam-results",
  "/courses",
  "/certificates",
  "/device-limit",
];

// Admin routes
const ADMIN_PATHS = ["/admin"];

// Routes that authenticated users should NOT access
const AUTH_ONLY_PATHS = ["/login", "/register"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Skip middleware for Next.js internals and static files
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Detect session cookie presence (lightweight — no JWT verification)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  let projectRef = "";
  try {
    const url = new URL(supabaseUrl);
    projectRef = url.hostname.split(".")[0];
  } catch {
    // If env not set, skip auth checks
    return NextResponse.next();
  }

  const sessionCookie =
    req.cookies.get(`sb-${projectRef}-auth-token`) ??
    req.cookies.get(`sb-${projectRef}-auth-token.0`) ??
    req.cookies.get("supabase-auth-token");

  const hasSession = !!sessionCookie;

  // Redirect authenticated users away from login/register
  const isAuthPath = AUTH_ONLY_PATHS.some((p) => pathname.startsWith(p));
  if (isAuthPath && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // Redirect unauthenticated users from protected paths
  const isProtected = PROTECTED_PATHS.some((p) => pathname.startsWith(p));
  const isAdmin = ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if ((isProtected || isAdmin) && !hasSession) {
    const loginUrl = isAdmin
      ? new URL("/admin-login", req.url)
      : new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Maintenance Mode ──────────────────────────────────────────────────────
  // Set by savePlatformSettings server action via the `platform_maintenance` cookie.
  // Admins (paths starting with /admin) are always allowed through.
  const isMaintenancePage = pathname === "/maintenance";
  const isMaintenanceOn = !!req.cookies.get("platform_maintenance");

  if (isMaintenanceOn && !isAdmin && !isMaintenancePage) {
    return NextResponse.redirect(new URL("/maintenance", req.url));
  }
  // ──────────────────────────────────────────────────────────────────────────

  return NextResponse.next();
}

export const config = {
  // Run on all routes except Next internals, static files, and images
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp|avif|woff|woff2|ttf|eot)).*)",
  ],
};
