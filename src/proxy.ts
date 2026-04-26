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
  "/device-limit",
];

function isPublicPath(path: string) {
  return publicRoutes.some((route) => path === route || path.startsWith(`${route}/`));
}

function hasSupabaseSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some(({ name }) =>
    name.startsWith("sb-") || name.includes("supabase")
  );
}

export default async function middleware(request: NextRequest) {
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

  // 1. FAST PATH: Skip for API (except webhooks) and static assets
  if (path.startsWith("/api") && !path.startsWith("/api/webhooks")) {
    return response;
  }

  response.headers.set("x-locale", "ar");

  const isPublicRoute = isPublicPath(path);
  const hasAuthCookie = hasSupabaseSessionCookie(request);

  // 2. CHECK CACHED MAINTENANCE MODE
  let isMaintenance = request.cookies.get("manasa-maintenance-mode")?.value === "true";
  const maintenanceFetched = !!request.cookies.get("manasa-maintenance-mode");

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

  // 3. FETCH DATA ONLY IF NECESSARY
  // If we don't have a cached maintenance mode, fetch it.
  const maintenancePromise = !maintenanceFetched
    ? supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "maintenance_mode")
        .single()
    : Promise.resolve({ data: { value: isMaintenance }, error: null });

  const userPromise = hasAuthCookie
    ? supabase.auth.getUser()
    : Promise.resolve({ data: { user: null } });

  const [
    { data: { user } },
    { data: maintenance },
  ] = await Promise.all([userPromise, maintenancePromise]);

  if (!maintenanceFetched && maintenance) {
    isMaintenance = maintenance.value === true || maintenance.value === "true";
    // Cache maintenance mode in cookie for 5 minutes
    response.cookies.set("manasa-maintenance-mode", String(isMaintenance), { maxAge: 300 });
  }

  // 4. MAINTENANCE LOGIC
  if (!isMaintenance && path === "/maintenance") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = user ? "/dashboard" : "/";
    return NextResponse.redirect(redirectUrl);
  }

  if (isMaintenance) {
    if (
      path.startsWith("/maintenance") ||
      path.startsWith("/admin-login") ||
      path.startsWith("/login") ||
      path.startsWith("/api")
    ) {
      return response;
    }

    if (!user) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/maintenance";
      return NextResponse.redirect(redirectUrl);
    }
  }

  // 5. AUTH CHECK
  if (!hasAuthCookie && !isPublicRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectTo", path);
    return NextResponse.redirect(redirectUrl);
  }

  if (!user) {
    return response;
  }

  // 6. CACHED PROFILE CHECK
  const cachedProfile = request.cookies.get("manasa-user-profile")?.value;
  const currentDeviceId = request.cookies.get("manasa_device_id")?.value;
  const cachedDeviceCheck = request.cookies.get("manasa-device-ok")?.value;

  let profile: { role: string; approval_status: string; grade_level: string | null } | null = null;
  let deviceIds: string[] = [];

  if (cachedProfile) {
    try {
      profile = JSON.parse(decodeURIComponent(cachedProfile));
    } catch {
      profile = null;
    }
  }

  const canReuseRecentDeviceCheck = !!currentDeviceId && cachedDeviceCheck === currentDeviceId;

  // Only fetch profile if not cached.
  // For students, avoid re-checking the same device on every navigation by
  // caching a short-lived positive validation cookie.
  if (!profile || (profile.role === 'student' && !canReuseRecentDeviceCheck)) {
    const profilePromise = profile 
      ? Promise.resolve({ data: profile, error: null })
      : supabase
        .from("profiles")
        .select("role, approval_status, grade_level")
        .eq("id", user.id)
        .single();
    
    const devicesPromise = supabase.from("user_devices").select("device_id").eq("user_id", user.id);

    const [profileRes, devicesRes] = await Promise.all([profilePromise, devicesPromise]);
    
    if (profileRes.data && !profile) {
      profile = profileRes.data as { role: string; approval_status: string; grade_level: string | null };
      response.cookies.set("manasa-user-profile", encodeURIComponent(JSON.stringify(profile)), { maxAge: 600 });
    }

    if (devicesRes.data) {
      deviceIds = devicesRes.data.map((device: { device_id: string }) => device.device_id);
    }
  }

  if (!profile) {
    return response;
  }

  const isAdmin = profile.role === "admin" || profile.role === "super_admin";

  // 7. STRICT DEVICE CHECK (Students Only)
  if (profile.role === "student" && !path.startsWith("/device-limit") && !path.startsWith("/api") && !path.startsWith("/_next") && !path.startsWith("/login") && !path.startsWith("/register") && path !== "/pending-approval") {
    const isRegistered = canReuseRecentDeviceCheck || (currentDeviceId ? deviceIds.includes(currentDeviceId) : false);
    
    // If NOT registered, they MUST go to device-limit page
    // This prevents the auto-registration loop and allows admins to kick users
    if (!isRegistered) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/device-limit";
      const redirectResponse = NextResponse.redirect(redirectUrl);
      
      // Copy cookies to redirect response
      if (profile) {
        redirectResponse.cookies.set("manasa-user-profile", encodeURIComponent(JSON.stringify(profile)), { maxAge: 600 });
      }
      
      return redirectResponse;
    }

    if (currentDeviceId) {
      response.cookies.set("manasa-device-ok", currentDeviceId, { maxAge: 60, path: "/" });
    }
  }

  // 8. MAINTENANCE FOR LOGGED-IN USERS
  if (isMaintenance && !isAdmin && !path.startsWith("/maintenance") && !path.startsWith("/device-limit")) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/maintenance";
    const maintenanceResponse = NextResponse.redirect(redirectUrl);
    
    if (profile) {
       maintenanceResponse.cookies.set("manasa-user-profile", encodeURIComponent(JSON.stringify(profile)), { maxAge: 600 });
    }
    
    return maintenanceResponse;
  }

  // 9. SET HEADERS FOR DOWNSTREAM
  response.headers.set("x-user-id", user.id);
  response.headers.set("x-user-role", profile.role || "student");
  if (profile.grade_level) {
    response.headers.set("x-user-grade", encodeURIComponent(profile.grade_level));
  }

  // 10. APPROVAL & ROUTING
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

  if (isAdmin && (path.startsWith("/dashboard") || path.startsWith("/courses") || path.startsWith("/studio") || path.startsWith("/parent") || path === "/")) {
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
