import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const publicRoutes = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/api/webhooks/paymob",
  "/verify",
  "/public",
  "/maintenance",
  "/about",
  "/courses",
  "/admin-login",
];

function isPublicPath(path: string) {
  return publicRoutes.some((route) => path === route || path.startsWith(`${route}/`));
}

function hasSupabaseSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some(({ name }) =>
    name.startsWith("sb-") || name.includes("supabase")
  );
}

export default async function proxy(request: NextRequest) {
  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseContextUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const supabaseContextKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  if (!supabaseContextUrl || !supabaseContextKey) {
    return response;
  }

  const path = request.nextUrl.pathname;

  if (path.startsWith("/api") && !path.startsWith("/api/webhooks")) {
    return response;
  }

  response.headers.set("x-locale", "ar");

  const isPublicRoute = isPublicPath(path);
  const hasAuthCookie = hasSupabaseSessionCookie(request);


  const supabase = createServerClient(supabaseContextUrl, supabaseContextKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value);
        });
      },
    },
  });

  const maintenancePromise = supabase
    .from("platform_settings")
    .select("value")
    .eq("key", "maintenance_mode")
    .single();

  const userPromise = hasAuthCookie
    ? supabase.auth.getUser()
    : Promise.resolve({ data: { user: null } });

  const [
    { data: { user } },
    { data: maintenance },
  ] = await Promise.all([userPromise, maintenancePromise]);

  const isMaintenance = maintenance?.value === true || maintenance?.value === "true";

  // 1. If maintenance is OFF and user is on /maintenance, send them away
  if (!isMaintenance && path === "/maintenance") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = user ? "/dashboard" : "/";
    return NextResponse.redirect(redirectUrl);
  }

  // 2. If maintenance is ON:
  if (isMaintenance) {
    // Always allow these paths without any further checks
    if (
      path.startsWith("/maintenance") ||
      path.startsWith("/admin-login") ||
      path.startsWith("/login") ||
      path.startsWith("/api")
    ) {
      return response;
    }

    // If not logged in, force to maintenance
    if (!user) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/maintenance";
      return NextResponse.redirect(redirectUrl);
    }
  }

  // 3. Auth Check (only if not a public route)
  if (!hasAuthCookie && !isPublicRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectTo", path);
    return NextResponse.redirect(redirectUrl);
  }

  if (!user) {
    return response;
  }

  // Fetch Profile for Role-based logic
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, approval_status, grade_level")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return response;
  }

  const isAdmin = profile.role === "admin" || profile.role === "super_admin";

  // 4. Maintenance check for logged-in non-admins
  if (isMaintenance && !isAdmin && !path.startsWith("/maintenance")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/maintenance";
    return NextResponse.redirect(redirectUrl);
  }

  response.headers.set("x-user-id", user.id);
  response.headers.set("x-user-role", profile.role || "student");
  if (profile.grade_level) {
    response.headers.set("x-user-grade", encodeURIComponent(profile.grade_level));
  }

  const isPendingApproval = ["pending", "pending_verification"].includes(profile.approval_status);
  const isApprovedStudentState = ["approved", "active"].includes(profile.approval_status);

  if (profile.role === "student" && isPendingApproval && path !== "/pending-approval") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/pending-approval";
    return NextResponse.redirect(redirectUrl);
  }

  if (profile.role === "student" && !isApprovedStudentState && !isPendingApproval && path !== "/pending-approval") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/pending-approval";
    return NextResponse.redirect(redirectUrl);
  }

  const role = profile.role as string;

  if (role === "student" && (path.startsWith("/admin") || path.startsWith("/studio") || path.startsWith("/parent"))) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  if (isAdmin && (path.startsWith("/dashboard") || path.startsWith("/courses") || path.startsWith("/studio") || path.startsWith("/parent"))) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/admin";
    return NextResponse.redirect(redirectUrl);
  }

  if (path.startsWith("/admin") && !path.startsWith("/admin-login") && !isAdmin) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    return NextResponse.redirect(redirectUrl);
  }

  if (path.startsWith("/studio") && role !== "instructor" && !isAdmin) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    return NextResponse.redirect(redirectUrl);
  }

  if (path.startsWith("/parent") && role !== "parent" && !isAdmin) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    return NextResponse.redirect(redirectUrl);
  }

  if ((path === "/login" || path === "/register" || path === "/" || path === "/admin-login") && !request.nextUrl.searchParams.has("logout")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = isAdmin ? "/admin" : role === "parent" ? "/parent/dashboard" : "/dashboard";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.json|manifest\\.webmanifest|workbox-.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
